import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type AudioMeta,
  type BookmarkRecord,
  type DownloadRecord,
  type FileFolderRecord,
  type HistoryRecord,
  type MainTab,
  type PlaylistRecord,
  type RepeatMode,
  type VideoMeta,
  type VirtualFileMeta,
} from '../types';
import { computeSha256Hex, isApkFilename, sanitizeFilename, uid } from '../utils/format';
import { extractAudioMetadata, extractVideoMetadata } from '../utils/mediaMeta';
import { db } from '../utils/storage';

const SETTINGS_KEY = 'ultra_player_settings_v1';
const THEME_KEY = 'ultra_player_theme';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface DownloadProgressState {
  bytesPerSec: number;
}

interface AppContextValue {
  // Navigation & overlays
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  openFileManager: () => void;
  openDownloads: () => void;
  openSettings: () => void;
  activeModal: 'files' | 'downloads' | 'settings' | null;
  closeModal: () => void;
  playingVideoId: string | null;
  openVideoPlayer: (id: string) => void;
  closeVideoPlayer: () => void;

  // Settings & theme
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;

  // Toasts
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Videos
  videos: VideoMeta[];
  importingVideos: boolean;
  importVideoFiles: (files: FileList | File[]) => Promise<void>;
  deleteVideoItem: (id: string) => Promise<void>;
  saveVideoPosition: (id: string, position: number) => Promise<void>;

  // Audio & playlists
  audioTracks: AudioMeta[];
  playlists: PlaylistRecord[];
  importingAudio: boolean;
  importAudioFiles: (files: FileList | File[]) => Promise<void>;
  deleteAudioItem: (id: string) => Promise<void>;
  createPlaylist: (name: string) => Promise<void>;
  renamePlaylist: (id: string, name: string) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;

  // Audio player engine
  queue: string[];
  currentTrackId: string | null;
  currentTrack: AudioMeta | null;
  isAudioPlaying: boolean;
  audioCurrentTime: number;
  audioDuration: number;
  audioVolume: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playTrack: (trackId: string, newQueue?: string[]) => Promise<void>;
  toggleAudioPlayPause: () => Promise<void>;
  playNextTrack: () => void;
  playPrevTrack: () => void;
  seekAudio: (time: number) => void;
  setAudioVolume: (vol: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  removeFromQueue: (trackId: string) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  enqueueTrack: (trackId: string) => void;
  stopAudio: () => void;

  // Browser
  bookmarks: BookmarkRecord[];
  history: HistoryRecord[];
  addBookmark: (title: string, url: string) => Promise<void>;
  removeBookmark: (id: string) => Promise<void>;
  addHistoryEntry: (title: string, url: string) => Promise<void>;
  removeHistoryEntry: (id: string) => Promise<void>;
  clearBrowserHistory: () => Promise<void>;

  // File manager
  folders: FileFolderRecord[];
  files: VirtualFileMeta[];
  importGeneralFiles: (fileList: FileList | File[], folderId: string | null) => Promise<void>;
  createFolder: (name: string, parentId: string | null) => Promise<void>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolderRecursive: (id: string) => Promise<void>;
  renameFileItem: (id: string, name: string) => Promise<void>;
  moveFileItem: (id: string, targetFolderId: string | null) => Promise<void>;
  copyFileItem: (id: string, targetFolderId: string | null) => Promise<void>;
  deleteFileItem: (id: string) => Promise<void>;
  saveRestoredBlobToFiles: (blob: Blob, name: string, mimeType: string) => Promise<void>;
  refreshLibrary: () => Promise<void>;

  // Downloads
  downloads: DownloadRecord[];
  downloadSpeeds: Record<string, DownloadProgressState>;
  activeDownloadCount: number;
  startDownload: (url: string, suggestedFilename?: string) => Promise<void>;
  pauseDownload: (id: string) => void;
  resumeDownload: (id: string) => Promise<void>;
  cancelDownload: (id: string) => Promise<void>;
  deleteDownloadRecord: (id: string, deleteFileToo?: boolean) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTabState] = useState<MainTab>('videos');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<'files' | 'downloads' | 'settings' | null>(null);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [videos, setVideos] = useState<VideoMeta[]>([]);
  const [importingVideos, setImportingVideos] = useState(false);

  const [audioTracks, setAudioTracks] = useState<AudioMeta[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistRecord[]>([]);
  const [importingAudio, setImportingAudio] = useState(false);

  const [queue, setQueue] = useState<string[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioVolume, setAudioVolumeState] = useState(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioObjectUrlRef = useRef<string | null>(null);

  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [history, setHistory] = useState<HistoryRecord[]>([]);

  const [folders, setFolders] = useState<FileFolderRecord[]>([]);
  const [files, setFiles] = useState<VirtualFileMeta[]>([]);

  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [downloadSpeeds, setDownloadSpeeds] = useState<Record<string, DownloadProgressState>>({});
  const downloadControllersRef = useRef<Map<string, AbortController>>(new Map());
  const downloadChunksRef = useRef<Map<string, Uint8Array[]>>(new Map());

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Theme application
  useEffect(() => {
    const apply = () => {
      const isDark =
        settings.theme === 'dark' ||
        (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
    };
    apply();
    try {
      localStorage.setItem(THEME_KEY, settings.theme);
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const refreshLibrary = useCallback(async () => {
    try {
      const [v, a, p, bm, hi, fo, fi, dl] = await Promise.all([
        db.listVideosMeta(),
        db.listAudioMeta(),
        db.listPlaylists(),
        db.listBookmarks(),
        db.listHistory(),
        db.listFolders(),
        db.listFilesMeta(),
        db.listDownloads(),
      ]);
      setVideos(v);
      setAudioTracks(a);
      setPlaylists(p.sort((x, y) => y.updatedAt - x.updatedAt));
      setBookmarks(bm.sort((x, y) => y.createdAt - x.createdAt));
      setHistory(hi.sort((x, y) => y.visitedAt - x.visitedAt));
      setFolders(fo.sort((x, y) => x.name.localeCompare(y.name)));
      setFiles(fi.sort((x, y) => y.updatedAt - x.updatedAt));
      // Interrupted active downloads from previous session become failed/paused honestly
      const normalizedDownloads = dl.map((item) =>
        item.status === 'downloading'
          ? {
              ...item,
              status: item.supportsRange && item.receivedBytes > 0 ? ('paused' as const) : ('failed' as const),
              error: item.supportsRange ? 'Interrupted before completion' : 'Download interrupted when app closed',
            }
          : item
      );
      setDownloads(normalizedDownloads);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load local library', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  const setActiveTab = useCallback((tab: MainTab) => {
    setActiveTabState(tab);
  }, []);

  // Ensure hidden HTMLAudioElement exists once for seamless background playback across swipe tabs
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = 1;
    audioElRef.current = audio;

    const onTimeUpdate = () => setAudioCurrentTime(audio.currentTime || 0);
    const onDuration = () => setAudioDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onPlay = () => setIsAudioPlaying(true);
    const onPause = () => setIsAudioPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onDuration);
    audio.addEventListener('durationchange', onDuration);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onDuration);
      audio.removeEventListener('durationchange', onDuration);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.pause();
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
    };
  }, []);

  // Keep latest refs for audio ended handler & media session
  const queueRef = useRef(queue);
  const currentTrackIdRef = useRef(currentTrackId);
  const shuffleRef = useRef(shuffle);
  const repeatModeRef = useRef(repeatMode);
  queueRef.current = queue;
  currentTrackIdRef.current = currentTrackId;
  shuffleRef.current = shuffle;
  repeatModeRef.current = repeatMode;

  const playTrack = useCallback(
    async (trackId: string, newQueue?: string[]) => {
      const record = await db.getAudio(trackId);
      if (!record || !audioElRef.current) {
        notify('Audio file could not be loaded', 'error');
        return;
      }
      if (newQueue) {
        setQueue(newQueue);
      } else {
        setQueue((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
      }
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
      const url = URL.createObjectURL(record.blob);
      audioObjectUrlRef.current = url;
      const audio = audioElRef.current;
      audio.src = url;
      setCurrentTrackId(trackId);
      setAudioCurrentTime(0);
      setAudioDuration(record.duration || 0);
      try {
        await audio.play();
      } catch {
        setIsAudioPlaying(false);
      }
    },
    [notify]
  );

  const playNextTrack = useCallback(() => {
    const q = queueRef.current;
    if (q.length === 0) return;
    const currentId = currentTrackIdRef.current;
    const currentIndex = currentId ? q.indexOf(currentId) : -1;

    if (repeatModeRef.current === 'one' && currentId && audioElRef.current) {
      audioElRef.current.currentTime = 0;
      void audioElRef.current.play();
      return;
    }

    let nextIndex: number;
    if (shuffleRef.current && q.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * q.length);
      } while (nextIndex === currentIndex);
    } else {
      nextIndex = currentIndex + 1;
      if (nextIndex >= q.length) {
        if (repeatModeRef.current === 'all') {
          nextIndex = 0;
        } else {
          setIsAudioPlaying(false);
          return;
        }
      }
    }
    void playTrack(q[nextIndex]);
  }, [playTrack]);

  const playPrevTrack = useCallback(() => {
    const audio = audioElRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const q = queueRef.current;
    if (q.length === 0) return;
    const currentId = currentTrackIdRef.current;
    const currentIndex = currentId ? q.indexOf(currentId) : 0;
    const prevIndex = currentIndex > 0 ? currentIndex - 1 : q.length - 1;
    void playTrack(q[prevIndex]);
  }, [playTrack]);

  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) return;
    const onEnded = () => playNextTrack();
    audio.addEventListener('ended', onEnded);
    return () => audio.removeEventListener('ended', onEnded);
  }, [playNextTrack]);

  const toggleAudioPlayPause = useCallback(async () => {
    const audio = audioElRef.current;
    if (!audio) return;
    if (!currentTrackIdRef.current && audioTracks.length > 0) {
      await playTrack(audioTracks[0].id, audioTracks.map((t) => t.id));
      return;
    }
    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        notify('Playback could not start', 'error');
      }
    } else {
      audio.pause();
    }
  }, [audioTracks, notify, playTrack]);

  const seekAudio = useCallback((time: number) => {
    const audio = audioElRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = Math.max(0, Math.min(time, Number.isFinite(audio.duration) ? audio.duration : time));
    setAudioCurrentTime(audio.currentTime);
  }, []);

  const setAudioVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setAudioVolumeState(clamped);
    if (audioElRef.current) audioElRef.current.volume = clamped;
  }, []);

  const stopAudio = useCallback(() => {
    const audio = audioElRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
      audioObjectUrlRef.current = null;
    }
    setCurrentTrackId(null);
    setIsAudioPlaying(false);
    setAudioCurrentTime(0);
    setAudioDuration(0);
  }, []);

  // Media Session API for OS lock-screen / notification controls
  const currentTrack = audioTracks.find((t) => t.id === currentTrackId) ?? null;

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.coverDataUrl
          ? [{ src: currentTrack.coverDataUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.setActionHandler('play', () => void toggleAudioPlayPause());
      navigator.mediaSession.setActionHandler('pause', () => void toggleAudioPlayPause());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNextTrack());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seekAudio(details.seekTime);
      });
    } catch {
      // ignore unsupported MediaSession properties
    }
  }, [currentTrack, playNextTrack, playPrevTrack, seekAudio, toggleAudioPlayPause]);

  // Videos actions
  const importVideoFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const list = Array.from(fileList).filter(
        (f) => f.type.startsWith('video/') || /\.(mp4|webm|mkv|mov|avi|m4v|3gp|ogv)$/i.test(f.name)
      );
      if (list.length === 0) {
        notify('Select one or more supported video files', 'error');
        return;
      }
      setImportingVideos(true);
      try {
        let added = 0;
        for (const file of list) {
          const meta = await extractVideoMetadata(file);
          const record = {
            id: uid('vid'),
            name: file.name,
            size: file.size,
            mimeType: file.type || 'video/mp4',
            duration: meta.duration,
            width: meta.width,
            height: meta.height,
            addedAt: Date.now(),
            position: 0,
            thumbnailDataUrl: meta.thumbnailDataUrl,
            blob: file,
          };
          await db.putVideo(record);
          added += 1;
        }
        setVideos(await db.listVideosMeta());
        notify(`Imported ${added} ${added === 1 ? 'video' : 'videos'}`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to import videos', 'error');
      } finally {
        setImportingVideos(false);
      }
    },
    [notify]
  );

  const deleteVideoItem = useCallback(
    async (id: string) => {
      await db.deleteVideo(id);
      setVideos((prev) => prev.filter((v) => v.id !== id));
      if (playingVideoId === id) setPlayingVideoId(null);
      notify('Video removed from library', 'info');
    },
    [notify, playingVideoId]
  );

  const saveVideoPosition = useCallback(async (id: string, position: number) => {
    await db.updateVideoPosition(id, position);
    setVideos((prev) =>
      prev.map((v) => (v.id === id ? { ...v, position, lastPlayedAt: Date.now() } : v))
    );
  }, []);

  // Audio actions
  const importAudioFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const list = Array.from(fileList).filter(
        (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac|opus|webm)$/i.test(f.name)
      );
      if (list.length === 0) {
        notify('Select one or more supported audio files', 'error');
        return;
      }
      setImportingAudio(true);
      try {
        let added = 0;
        for (const file of list) {
          const meta = await extractAudioMetadata(file, file.name);
          await db.putAudio({
            id: uid('aud'),
            name: file.name,
            title: meta.title,
            artist: meta.artist,
            album: meta.album,
            size: file.size,
            mimeType: file.type || 'audio/mpeg',
            duration: meta.duration,
            addedAt: Date.now(),
            coverDataUrl: meta.coverDataUrl,
            blob: file,
          });
          added += 1;
        }
        const updated = await db.listAudioMeta();
        setAudioTracks(updated);
        notify(`Added ${added} ${added === 1 ? 'track' : 'tracks'}`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to import audio files', 'error');
      } finally {
        setImportingAudio(false);
      }
    },
    [notify]
  );

  const deleteAudioItem = useCallback(
    async (id: string) => {
      await db.deleteAudio(id);
      setAudioTracks((prev) => prev.filter((t) => t.id !== id));
      setQueue((prev) => prev.filter((tid) => tid !== id));
      if (currentTrackIdRef.current === id) {
        stopAudio();
      }
      // Remove from playlists
      const pls = await db.listPlaylists();
      for (const pl of pls) {
        if (pl.trackIds.includes(id)) {
          await db.putPlaylist({
            ...pl,
            trackIds: pl.trackIds.filter((tid) => tid !== id),
            updatedAt: Date.now(),
          });
        }
      }
      setPlaylists((await db.listPlaylists()).sort((x, y) => y.updatedAt - x.updatedAt));
      notify('Track removed', 'info');
    },
    [notify, stopAudio]
  );

  const createPlaylist = useCallback(
    async (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const now = Date.now();
      const pl: PlaylistRecord = { id: uid('pl'), name: clean, trackIds: [], createdAt: now, updatedAt: now };
      await db.putPlaylist(pl);
      setPlaylists((prev) => [pl, ...prev]);
      notify(`Created playlist "${clean}"`, 'success');
    },
    [notify]
  );

  const renamePlaylist = useCallback(async (id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setPlaylists((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        const updated = { ...target, name: clean, updatedAt: Date.now() };
        void db.putPlaylist(updated);
        return prev.map((p) => (p.id === id ? updated : p));
      }
      return prev;
    });
  }, []);

  const deletePlaylist = useCallback(
    async (id: string) => {
      await db.deletePlaylist(id);
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      notify('Playlist deleted', 'info');
    },
    [notify]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      if (target.trackIds.includes(trackId)) {
        notify('Track is already in this playlist', 'info');
        return;
      }
      const updated = { ...target, trackIds: [...target.trackIds, trackId], updatedAt: Date.now() };
      await db.putPlaylist(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      notify(`Added to "${target.name}"`, 'success');
    },
    [notify, playlists]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      const updated = {
        ...target,
        trackIds: target.trackIds.filter((id) => id !== trackId),
        updatedAt: Date.now(),
      };
      await db.putPlaylist(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    },
    [playlists]
  );

  const removeFromQueue = useCallback((trackId: string) => {
    setQueue((prev) => prev.filter((id) => id !== trackId));
  }, []);

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (toIndex < 0 || toIndex >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, item);
      return copy;
    });
  }, []);

  const enqueueTrack = useCallback(
    (trackId: string) => {
      setQueue((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
      notify('Added to queue', 'success');
    },
    [notify]
  );

  // Browser bookmarks & history
  const addBookmark = useCallback(
    async (title: string, url: string) => {
      const existing = bookmarks.find((b) => b.url === url);
      if (existing) {
        notify('Already bookmarked', 'info');
        return;
      }
      const record: BookmarkRecord = { id: uid('bm'), title: title || url, url, createdAt: Date.now() };
      await db.putBookmark(record);
      setBookmarks((prev) => [record, ...prev]);
      notify('Bookmark saved', 'success');
    },
    [bookmarks, notify]
  );

  const removeBookmark = useCallback(async (id: string) => {
    await db.deleteBookmark(id);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const addHistoryEntry = useCallback(async (title: string, url: string) => {
    const record: HistoryRecord = { id: uid('hist'), title: title || url, url, visitedAt: Date.now() };
    await db.putHistory(record);
    setHistory((prev) => [record, ...prev].slice(0, 200));
  }, []);

  const removeHistoryEntry = useCallback(async (id: string) => {
    await db.deleteHistory(id);
    setHistory((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const clearBrowserHistory = useCallback(async () => {
    await db.clearHistory();
    setHistory([]);
    notify('Browsing history cleared', 'info');
  }, [notify]);

  // File manager helpers
  const ensureDownloadsFolder = useCallback(async (): Promise<string> => {
    const existingFolders = await db.listFolders();
    const found = existingFolders.find((f) => f.parentId === null && f.name.toLowerCase() === 'downloads');
    if (found) return found.id;
    const now = Date.now();
    const created: FileFolderRecord = {
      id: uid('fld'),
      name: 'Downloads',
      parentId: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.putFolder(created);
    setFolders((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created.id;
  }, []);

  const importGeneralFiles = useCallback(
    async (fileList: FileList | File[], folderId: string | null) => {
      const list = Array.from(fileList);
      if (list.length === 0) return;
      for (const file of list) {
        const now = Date.now();
        let sha256: string | undefined;
        if (isApkFilename(file.name) && file.size < 150 * 1024 * 1024) {
          try {
            sha256 = await computeSha256Hex(file);
          } catch {
            sha256 = undefined;
          }
        }
        await db.putFile({
          id: uid('file'),
          name: file.name,
          folderId,
          mimeType: file.type || (isApkFilename(file.name) ? 'application/vnd.android.package-archive' : 'application/octet-stream'),
          size: file.size,
          createdAt: now,
          updatedAt: now,
          sha256,
          source: 'import',
          blob: file,
        });
      }
      setFiles((await db.listFilesMeta()).sort((a, b) => b.updatedAt - a.updatedAt));
      notify(`Added ${list.length} ${list.length === 1 ? 'file' : 'files'}`, 'success');
    },
    [notify]
  );

  const createFolder = useCallback(
    async (name: string, parentId: string | null) => {
      const clean = sanitizeFilename(name);
      const now = Date.now();
      const folder: FileFolderRecord = { id: uid('fld'), name: clean, parentId, createdAt: now, updatedAt: now };
      await db.putFolder(folder);
      setFolders((prev) => [...prev, folder].sort((a, b) => a.name.localeCompare(b.name)));
      notify(`Folder "${clean}" created`, 'success');
    },
    [notify]
  );

  const renameFolder = useCallback(async (id: string, name: string) => {
    const clean = sanitizeFilename(name);
    const all = await db.listFolders();
    const target = all.find((f) => f.id === id);
    if (!target) return;
    await db.putFolder({ ...target, name: clean, updatedAt: Date.now() });
    setFolders((await db.listFolders()).sort((a, b) => a.name.localeCompare(b.name)));
  }, []);

  const deleteFolderRecursive = useCallback(
    async (id: string) => {
      const allFolders = await db.listFolders();
      const allFiles = await db.listFilesMeta();
      const toDelete = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const f of allFolders) {
          if (f.parentId && toDelete.has(f.parentId) && !toDelete.has(f.id)) {
            toDelete.add(f.id);
            changed = true;
          }
        }
      }
      for (const file of allFiles) {
        if (file.folderId && toDelete.has(file.folderId)) {
          await db.deleteFile(file.id);
        }
      }
      for (const fid of toDelete) {
        await db.deleteFolder(fid);
      }
      setFolders((await db.listFolders()).sort((a, b) => a.name.localeCompare(b.name)));
      setFiles((await db.listFilesMeta()).sort((a, b) => b.updatedAt - a.updatedAt));
      notify('Folder deleted', 'info');
    },
    [notify]
  );

  const renameFileItem = useCallback(async (id: string, name: string) => {
    const record = await db.getFile(id);
    if (!record) return;
    const clean = sanitizeFilename(name);
    await db.putFile({ ...record, name: clean, updatedAt: Date.now() });
    setFiles((await db.listFilesMeta()).sort((a, b) => b.updatedAt - a.updatedAt));
  }, []);

  const moveFileItem = useCallback(
    async (id: string, targetFolderId: string | null) => {
      const record = await db.getFile(id);
      if (!record) return;
      await db.putFile({ ...record, folderId: targetFolderId, updatedAt: Date.now() });
      setFiles((await db.listFilesMeta()).sort((a, b) => b.updatedAt - a.updatedAt));
      notify('File moved', 'success');
    },
    [notify]
  );

  const copyFileItem = useCallback(
    async (id: string, targetFolderId: string | null) => {
      const record = await db.getFile(id);
      if (!record) return;
      const now = Date.now();
      await db.putFile({
        ...record,
        id: uid('file'),
        name: targetFolderId === record.folderId ? `Copy of ${record.name}` : record.name,
        folderId: targetFolderId,
        createdAt: now,
        updatedAt: now,
      });
      setFiles((await db.listFilesMeta()).sort((a, b) => b.updatedAt - a.updatedAt));
      notify('File copied', 'success');
    },
    [notify]
  );

  const deleteFileItem = useCallback(
    async (id: string) => {
      await db.deleteFile(id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
      notify('File deleted', 'info');
    },
    [notify]
  );

  const saveRestoredBlobToFiles = useCallback(
    async (blob: Blob, name: string, mimeType: string) => {
      const now = Date.now();
      await db.putFile({
        id: uid('file'),
        name: sanitizeFilename(name),
        folderId: null,
        mimeType,
        size: blob.size,
        createdAt: now,
        updatedAt: now,
        source: 'restored',
        blob,
      });
      setFiles((await db.listFilesMeta()).sort((a, b) => b.updatedAt - a.updatedAt));
    },
    []
  );

  // Real streaming downloads
  const runDownloadStream = useCallback(
    async (record: DownloadRecord, startByte: number) => {
      const controller = new AbortController();
      downloadControllersRef.current.set(record.id, controller);

      let chunks = downloadChunksRef.current.get(record.id);
      if (!chunks || startByte === 0) {
        chunks = [];
        downloadChunksRef.current.set(record.id, chunks);
      }

      const updateDl = (patch: Partial<DownloadRecord>) => {
        setDownloads((prev) => {
          const next = prev.map((d) => (d.id === record.id ? { ...d, ...patch } : d));
          const updated = next.find((d) => d.id === record.id);
          if (updated) {
            const { chunks: _c, ...serializable } = updated;
            void db.putDownload(serializable);
          }
          return next;
        });
      };

      updateDl({ status: 'downloading', error: undefined });

      try {
        const headers: Record<string, string> = {};
        if (startByte > 0) {
          headers.Range = `bytes=${startByte}-`;
        }
        const res = await fetch(`/api/download?url=${encodeURIComponent(record.url)}`, {
          headers,
          signal: controller.signal,
        });

        if (!res.ok) {
          let errMsg = `HTTP ${res.status}`;
          try {
            const data = (await res.json()) as { error?: string };
            if (data.error) errMsg = data.error;
          } catch {
            // keep HTTP code
          }
          throw new Error(errMsg);
        }

        const isPartial = res.status === 206;
        if (startByte > 0 && !isPartial) {
          chunks = [];
          downloadChunksRef.current.set(record.id, chunks);
          startByte = 0;
        }

        const contentLength = Number(res.headers.get('content-length') || 0);
        const contentRange = res.headers.get('content-range');
        let totalBytes = contentLength + startByte;
        if (contentRange) {
          const match = /\/(\d+)$/.exec(contentRange);
          if (match) totalBytes = Number(match[1]);
        }
        const acceptRanges = (res.headers.get('accept-ranges') || '').toLowerCase();
        const supportsRange = acceptRanges.includes('bytes') || isPartial;
        const mimeType = res.headers.get('content-type') || record.mimeType || 'application/octet-stream';

        // Try extracting filename from upstream Content-Disposition if we didn't have a specific name
        let filename = record.filename;
        const disposition = res.headers.get('x-source-disposition') || '';
        const fnMatch = /filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i.exec(disposition);
        if (fnMatch && fnMatch[1]) {
          filename = sanitizeFilename(decodeURIComponent(fnMatch[1]));
        }

        updateDl({ totalBytes, supportsRange, mimeType, filename });

        if (!res.body) {
          throw new Error('Response body stream unavailable');
        }

        const reader = res.body.getReader();
        let received = startByte;
        let windowStart = performance.now();
        let windowBytes = 0;
        let lastUiFlush = performance.now();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            windowBytes += value.byteLength;
            const now = performance.now();
            if (now - lastUiFlush > 120) {
              const elapsedSec = Math.max(0.1, (now - windowStart) / 1000);
              const bytesPerSec = windowBytes / elapsedSec;
              setDownloadSpeeds((prev) => ({ ...prev, [record.id]: { bytesPerSec } }));
              setDownloads((prev) =>
                prev.map((d) => (d.id === record.id ? { ...d, receivedBytes: received, totalBytes } : d))
              );
              lastUiFlush = now;
              if (now - windowStart > 1500) {
                windowStart = now;
                windowBytes = 0;
              }
            }
          }
        }

        const blob = new Blob(chunks as BlobPart[], { type: mimeType });
        const downloadsFolderId = await ensureDownloadsFolder();
        const fileId = uid('file');
        const nowTs = Date.now();
        let sha256: string | undefined;
        if (isApkFilename(filename) && blob.size < 150 * 1024 * 1024) {
          try {
            sha256 = await computeSha256Hex(blob);
          } catch {
            sha256 = undefined;
          }
        }

        await db.putFile({
          id: fileId,
          name: filename,
          folderId: downloadsFolderId,
          mimeType,
          size: blob.size,
          createdAt: nowTs,
          updatedAt: nowTs,
          sha256,
          source: 'download',
          blob,
        });
        setFiles((await db.listFilesMeta()).sort((a, b) => b.updatedAt - a.updatedAt));

        downloadChunksRef.current.delete(record.id);
        updateDl({
          status: 'completed',
          receivedBytes: blob.size,
          totalBytes: blob.size,
          completedAt: nowTs,
          fileId,
        });
        notify(`Downloaded ${filename}`, 'success');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // Status already set by pause/cancel caller
          return;
        }
        downloadChunksRef.current.delete(record.id);
        const msg = err instanceof Error ? err.message : 'Download failed';
        updateDl({ status: 'failed', error: msg });
        notify(`Download failed: ${msg}`, 'error');
      } finally {
        downloadControllersRef.current.delete(record.id);
        setDownloadSpeeds((prev) => {
          const copy = { ...prev };
          delete copy[record.id];
          return copy;
        });
      }
    },
    [ensureDownloadsFolder, notify]
  );

  const startDownload = useCallback(
    async (rawUrl: string, suggestedFilename?: string) => {
      let parsed: URL;
      try {
        parsed = new URL(rawUrl.trim());
      } catch {
        notify('Enter a valid http:// or https:// URL', 'error');
        return;
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        notify('Only http:// and https:// URLs can be downloaded', 'error');
        return;
      }
      const pathName = parsed.pathname.split('/').filter(Boolean).pop() || '';
      const filename = sanitizeFilename(suggestedFilename || decodeURIComponent(pathName) || `download-${Date.now()}`);
      const record: DownloadRecord = {
        id: uid('dl'),
        url: parsed.toString(),
        filename,
        mimeType: 'application/octet-stream',
        totalBytes: 0,
        receivedBytes: 0,
        supportsRange: false,
        status: 'downloading',
        createdAt: Date.now(),
      };
      setDownloads((prev) => [record, ...prev]);
      await db.putDownload(record);
      void runDownloadStream(record, 0);
    },
    [notify, runDownloadStream]
  );

  const pauseDownload = useCallback((id: string) => {
    const controller = downloadControllersRef.current.get(id);
    if (controller) {
      controller.abort();
      downloadControllersRef.current.delete(id);
    }
    setDownloads((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const updated = { ...d, status: 'paused' as const };
        void db.putDownload(updated);
        return updated;
      })
    );
  }, []);

  const resumeDownload = useCallback(
    async (id: string) => {
      const target = downloads.find((d) => d.id === id);
      if (!target) return;
      const chunks = downloadChunksRef.current.get(id);
      const startByte = target.supportsRange && chunks ? target.receivedBytes : 0;
      await runDownloadStream(target, startByte);
    },
    [downloads, runDownloadStream]
  );

  const cancelDownload = useCallback(async (id: string) => {
    const controller = downloadControllersRef.current.get(id);
    if (controller) {
      controller.abort();
      downloadControllersRef.current.delete(id);
    }
    downloadChunksRef.current.delete(id);
    setDownloads((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const updated = { ...d, status: 'cancelled' as const };
        void db.putDownload(updated);
        return updated;
      })
    );
  }, []);

  const deleteDownloadRecord = useCallback(
    async (id: string, deleteFileToo = false) => {
      const target = downloads.find((d) => d.id === id);
      const controller = downloadControllersRef.current.get(id);
      if (controller) {
        controller.abort();
        downloadControllersRef.current.delete(id);
      }
      downloadChunksRef.current.delete(id);
      if (deleteFileToo && target?.fileId) {
        await db.deleteFile(target.fileId);
        setFiles((prev) => prev.filter((f) => f.id !== target.fileId));
      }
      await db.deleteDownload(id);
      setDownloads((prev) => prev.filter((d) => d.id !== id));
    },
    [downloads]
  );

  const activeDownloadCount = downloads.filter((d) => d.status === 'downloading').length;

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        searchQuery,
        setSearchQuery,
        isSearchOpen,
        setIsSearchOpen,
        openFileManager: () => setActiveModal('files'),
        openDownloads: () => setActiveModal('downloads'),
        openSettings: () => setActiveModal('settings'),
        activeModal,
        closeModal: () => setActiveModal(null),
        playingVideoId,
        openVideoPlayer: (id) => setPlayingVideoId(id),
        closeVideoPlayer: () => setPlayingVideoId(null),
        settings,
        updateSettings,
        toasts,
        notify,
        dismissToast,
        videos,
        importingVideos,
        importVideoFiles,
        deleteVideoItem,
        saveVideoPosition,
        audioTracks,
        playlists,
        importingAudio,
        importAudioFiles,
        deleteAudioItem,
        createPlaylist,
        renamePlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        queue,
        currentTrackId,
        currentTrack,
        isAudioPlaying,
        audioCurrentTime,
        audioDuration,
        audioVolume,
        shuffle,
        repeatMode,
        playTrack,
        toggleAudioPlayPause,
        playNextTrack,
        playPrevTrack,
        seekAudio,
        setAudioVolume,
        toggleShuffle: () => setShuffle((s) => !s),
        cycleRepeatMode: () =>
          setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off')),
        removeFromQueue,
        moveQueueItem,
        enqueueTrack,
        stopAudio,
        bookmarks,
        history,
        addBookmark,
        removeBookmark,
        addHistoryEntry,
        removeHistoryEntry,
        clearBrowserHistory,
        folders,
        files,
        importGeneralFiles,
        createFolder,
        renameFolder,
        deleteFolderRecursive,
        renameFileItem,
        moveFileItem,
        copyFileItem,
        deleteFileItem,
        saveRestoredBlobToFiles,
        refreshLibrary,
        downloads,
        downloadSpeeds,
        activeDownloadCount,
        startDownload,
        pauseDownload,
        resumeDownload,
        cancelDownload,
        deleteDownloadRecord,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
