import { stripExtension } from './format';

export interface VideoExtractedMeta {
  duration: number;
  width: number;
  height: number;
  thumbnailDataUrl?: string;
}

export async function extractVideoMetadata(file: Blob): Promise<VideoExtractedMeta> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;

    const cleanup = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };

    const finish = (meta: VideoExtractedMeta) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(meta);
    };

    const timer = window.setTimeout(() => {
      finish({ duration: video.duration || 0, width: video.videoWidth || 0, height: video.videoHeight || 0 });
    }, 6000);

    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    video.onerror = () => {
      window.clearTimeout(timer);
      finish({ duration: 0, width: 0, height: 0 });
    };

    video.onloadedmetadata = () => {
      const seekTime = Number.isFinite(video.duration) && video.duration > 1.2 ? Math.min(video.duration * 0.12, 8) : 0;
      try {
        video.currentTime = seekTime;
      } catch {
        window.clearTimeout(timer);
        finish({ duration: video.duration || 0, width: video.videoWidth || 0, height: video.videoHeight || 0 });
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      let thumbnailDataUrl: string | undefined;
      try {
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          const targetWidth = 480;
          const scale = targetWidth / video.videoWidth;
          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.78);
          }
        }
      } catch {
        thumbnailDataUrl = undefined;
      }
      finish({
        duration: Number.isFinite(video.duration) ? video.duration : 0,
        width: video.videoWidth || 0,
        height: video.videoHeight || 0,
        thumbnailDataUrl,
      });
    };

    video.src = url;
  });
}

export interface AudioExtractedMeta {
  duration: number;
  title: string;
  artist: string;
  album: string;
  coverDataUrl?: string;
}

function parseId3TextFrame(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.subarray(1);
  try {
    if (encoding === 1 || encoding === 2) {
      return new TextDecoder('utf-16').decode(payload).replace(/\0/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(payload).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

async function parseBasicId3v2(blob: Blob): Promise<Partial<AudioExtractedMeta>> {
  try {
    const headerSlice = await blob.slice(0, Math.min(blob.size, 256 * 1024)).arrayBuffer();
    const data = new Uint8Array(headerSlice);
    if (data.length < 10 || data[0] !== 0x49 || data[1] !== 0x44 || data[2] !== 0x33) {
      return {};
    }
    const version = data[3];
    if (version !== 3 && version !== 4) return {};

    const tagSize =
      ((data[6] & 0x7f) << 21) |
      ((data[7] & 0x7f) << 14) |
      ((data[8] & 0x7f) << 7) |
      (data[9] & 0x7f);

    const end = Math.min(data.length, tagSize + 10);
    let offset = 10;
    const result: Partial<AudioExtractedMeta> = {};

    while (offset + 10 <= end) {
      const frameId = String.fromCharCode(data[offset], data[offset + 1], data[offset + 2], data[offset + 3]);
      if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

      const size =
        version === 4
          ? ((data[offset + 4] & 0x7f) << 21) |
            ((data[offset + 5] & 0x7f) << 14) |
            ((data[offset + 6] & 0x7f) << 7) |
            (data[offset + 7] & 0x7f)
          : (data[offset + 4] << 24) | (data[offset + 5] << 16) | (data[offset + 6] << 8) | data[offset + 7];

      if (size <= 0 || offset + 10 + size > end) break;
      const frameData = data.subarray(offset + 10, offset + 10 + size);

      if (frameId === 'TIT2') result.title = parseId3TextFrame(frameData);
      if (frameId === 'TPE1') result.artist = parseId3TextFrame(frameData);
      if (frameId === 'TALB') result.album = parseId3TextFrame(frameData);
      if (frameId === 'APIC' && !result.coverDataUrl && frameData.length > 20) {
        let p = 1;
        while (p < frameData.length && frameData[p] !== 0) p += 1;
        const mime = new TextDecoder('iso-8859-1').decode(frameData.subarray(1, p)) || 'image/jpeg';
        p += 2; // skip null + picture type
        if (frameData[0] === 1 || frameData[0] === 2) {
          while (p + 1 < frameData.length && !(frameData[p] === 0 && frameData[p + 1] === 0)) p += 2;
          p += 2;
        } else {
          while (p < frameData.length && frameData[p] !== 0) p += 1;
          p += 1;
        }
        if (p < frameData.length) {
          const imgBytes = frameData.subarray(p);
          if (imgBytes.length < 180 * 1024) {
            let binary = '';
            for (let i = 0; i < imgBytes.length; i += 0x8000) {
              binary += String.fromCharCode(...imgBytes.subarray(i, i + 0x8000));
            }
            result.coverDataUrl = `data:${mime};base64,${btoa(binary)}`;
          }
        }
      }

      offset += 10 + size;
    }

    return result;
  } catch {
    return {};
  }
}

export async function extractAudioMetadata(file: Blob, filename: string): Promise<AudioExtractedMeta> {
  const id3 = await parseBasicId3v2(file);
  const baseName = stripExtension(filename);
  const dashParts = baseName.split(/\s[-–]\s/);
  const fallbackArtist = dashParts.length >= 2 ? dashParts[0].trim() : 'Unknown Artist';
  const fallbackTitle = dashParts.length >= 2 ? dashParts.slice(1).join(' - ').trim() : baseName;

  const duration = await new Promise<number>((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const timer = window.setTimeout(() => {
      URL.revokeObjectURL(url);
      resolve(0);
    }, 5000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const d = Number.isFinite(audio.duration) ? audio.duration : 0;
      URL.revokeObjectURL(url);
      resolve(d);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(0);
    };
    audio.src = url;
  });

  return {
    duration,
    title: id3.title || fallbackTitle,
    artist: id3.artist || fallbackArtist,
    album: id3.album || 'Local Library',
    coverDataUrl: id3.coverDataUrl,
  };
}
