import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDuration } from '../utils/format';
import { db } from '../utils/storage';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const VideoPlayerModal: React.FC = () => {
  const {
    playingVideoId,
    closeVideoPlayer,
    openVideoPlayer,
    videos,
    saveVideoPosition,
    settings,
    notify,
  } = useApp();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastSavedRef = useRef(0);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [playbackRate, setPlaybackRate] = useState(settings.defaultPlaybackRate || 1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!playingVideoId) return;
    let activeUrl: string | null = null;
    let cancelled = false;

    const load = async () => {
      setLoadError(null);
      const record = await db.getVideo(playingVideoId);
      if (cancelled) return;
      if (!record) {
        setLoadError('Video file could not be found in local storage.');
        return;
      }
      setTitle(record.name);
      activeUrl = URL.createObjectURL(record.blob);
      setVideoUrl(activeUrl);
      setDuration(record.duration || 0);
      setPlaybackRate(settings.defaultPlaybackRate || 1);
      lastSavedRef.current = record.position || 0;

      const v = videoRef.current;
      if (v) {
        v.onloadedmetadata = () => {
          setDuration(Number.isFinite(v.duration) ? v.duration : record.duration || 0);
          v.playbackRate = settings.defaultPlaybackRate || 1;
          if (
            settings.resumePlaybackPosition &&
            record.position > 2 &&
            v.duration > 0 &&
            record.position < v.duration - 2
          ) {
            v.currentTime = record.position;
          }
          void v.play().catch(() => setIsPlaying(false));
        };
      }
    };

    void load();

    return () => {
      cancelled = true;
      const currentPos = videoRef.current?.currentTime || lastSavedRef.current;
      if (playingVideoId && currentPos > 0) {
        void saveVideoPosition(playingVideoId, currentPos);
      }
      if (activeUrl) URL.revokeObjectURL(activeUrl);
      setVideoUrl(null);
      setIsPlaying(false);
      setCurrentTime(0);
    };
  }, [playingVideoId, saveVideoPosition, settings.defaultPlaybackRate, settings.resumePlaybackPosition]);

  const scheduleHideControls = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setControlsVisible(false);
      }
    }, 3200);
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!playingVideoId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const v = videoRef.current;
      if (!v) return;
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          void document.exitFullscreen();
        } else {
          closeVideoPlayer();
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        if (v.paused) void v.play();
        else v.pause();
        scheduleHideControls();
      } else if (e.key === 'ArrowRight') {
        v.currentTime = Math.min(v.duration || 0, v.currentTime + 10);
        scheduleHideControls();
      } else if (e.key === 'ArrowLeft') {
        v.currentTime = Math.max(0, v.currentTime - 10);
        scheduleHideControls();
      } else if (e.key === 'ArrowUp') {
        const next = Math.min(1, volume + 0.1);
        setVolume(next);
        setMuted(false);
        v.volume = next;
        v.muted = false;
      } else if (e.key === 'ArrowDown') {
        const next = Math.max(0, volume - 0.1);
        setVolume(next);
        v.volume = next;
      } else if (e.key.toLowerCase() === 'm') {
        const nextMuted = !muted;
        setMuted(nextMuted);
        v.muted = nextMuted;
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!playingVideoId) return null;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
    scheduleHideControls();
  };

  const skip = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
    scheduleHideControls();
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        const orientation = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
        if (orientation?.lock) {
          orientation.lock('landscape').catch(() => {});
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      notify('Fullscreen is not supported in this view', 'info');
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setControlsVisible(true);
    void saveVideoPosition(playingVideoId, 0);
    if (settings.autoplayNextVideo && videos.length > 1) {
      const idx = videos.findIndex((v) => v.id === playingVideoId);
      if (idx >= 0 && idx + 1 < videos.length) {
        openVideoPlayer(videos[idx + 1].id);
      }
    }
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCurrentTime(v.currentTime);
    if (Math.abs(v.currentTime - lastSavedRef.current) > 3) {
      lastSavedRef.current = v.currentTime;
      void saveVideoPosition(playingVideoId, v.currentTime);
    }
  };

  return (
    <div
      ref={containerRef}
      data-no-swipe="true"
      onMouseMove={scheduleHideControls}
      onClick={scheduleHideControls}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white select-none"
    >
      {/* Video Element */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {loadError ? (
          <div className="px-6 text-center">
            <p className="text-sm text-red-400">{loadError}</p>
            <button
              type="button"
              onClick={closeVideoPlayer}
              className="mt-4 rounded-xl bg-white/10 px-4 py-2 text-sm hover:bg-white/20"
            >
              Close
            </button>
          </div>
        ) : (
          <video
            ref={videoRef}
            src={videoUrl || undefined}
            playsInline
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            onDoubleClick={() => void toggleFullscreen()}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={handleTimeUpdate}
            onEnded={handleEnded}
            onError={() => setLoadError('This video format or codec is not supported by the browser.')}
            style={{ filter: `brightness(${brightness}%)` }}
            className="max-h-full max-w-full object-contain"
          />
        )}

        {/* Top bar */}
        <div
          className={`absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-gradient-to-b from-black/80 via-black/40 to-transparent px-4 py-4 transition-opacity duration-200 sm:px-6 ${
            controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-base font-semibold">{title}</h2>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeVideoPlayer();
            }}
            aria-label="Close player"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 backdrop-blur transition-colors hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Bottom controls */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-5 pt-10 transition-opacity duration-200 sm:px-6 ${
            controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          {/* Seek bar */}
          <div className="mb-3 flex items-center gap-3">
            <span className="w-12 text-right font-mono text-xs tabular-nums text-white/85">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, duration)}
              step={0.1}
              value={Math.min(currentTime, duration || 0)}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (videoRef.current) videoRef.current.currentTime = val;
                setCurrentTime(val);
              }}
              aria-label="Seek position"
              className="up-slider flex-1"
            />
            <span className="w-12 font-mono text-xs tabular-nums text-white/70">
              {formatDuration(duration)}
            </span>
          </div>

          {/* Controls row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => skip(-10)}
                aria-label="Rewind 10 seconds"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white/85 hover:bg-white/15"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-600 text-white shadow-lg shadow-violet-600/30 hover:bg-violet-500"
              >
                {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => skip(10)}
                aria-label="Forward 10 seconds"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white/85 hover:bg-white/15"
              >
                <RotateCw className="h-4 w-4" />
              </button>

              {/* Volume */}
              <div className="ml-2 hidden items-center gap-2 sm:flex">
                <button
                  type="button"
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    if (videoRef.current) videoRef.current.muted = next;
                  }}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15"
                >
                  {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setVolume(val);
                    setMuted(val === 0);
                    if (videoRef.current) {
                      videoRef.current.volume = val;
                      videoRef.current.muted = val === 0;
                    }
                  }}
                  aria-label="Volume"
                  className="up-slider w-20"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Brightness */}
              <div className="hidden items-center gap-2 md:flex" title="Brightness">
                <Sun className="h-4 w-4 text-white/75" />
                <input
                  type="range"
                  min={40}
                  max={150}
                  step={5}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  aria-label="Brightness"
                  className="up-slider w-20"
                />
              </div>

              {/* Speed */}
              <button
                type="button"
                onClick={() => {
                  const idx = SPEEDS.indexOf(playbackRate);
                  const next = SPEEDS[(idx + 1) % SPEEDS.length];
                  setPlaybackRate(next);
                  if (videoRef.current) videoRef.current.playbackRate = next;
                }}
                className="min-h-[38px] rounded-xl bg-white/10 px-3 font-mono text-xs font-medium tabular-nums hover:bg-white/20"
              >
                {playbackRate}x
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-white/15"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
