import React from 'react';
import { Music, Pause, Play, SkipForward, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const MiniPlayer: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    currentTrack,
    isAudioPlaying,
    audioCurrentTime,
    audioDuration,
    toggleAudioPlayPause,
    playNextTrack,
    stopAudio,
  } = useApp();

  if (!currentTrack || activeTab === 'music') return null;

  const progress = audioDuration > 0 ? Math.min(100, (audioCurrentTime / audioDuration) * 100) : 0;

  return (
    <div className="z-20 shrink-0 border-t border-zinc-200/80 bg-white/95 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#15151E]/95">
      <div className="h-0.5 w-full bg-zinc-200 dark:bg-zinc-800">
        <div
          className="h-full bg-violet-600 transition-[width] duration-150 dark:bg-violet-500"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-3 sm:px-6">
        <button
          type="button"
          onClick={() => setActiveTab('music')}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-violet-600/15 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400">
            {currentTrack.coverDataUrl ? (
              <img
                src={currentTrack.coverDataUrl}
                alt={currentTrack.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <Music className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {currentTrack.title}
            </p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{currentTrack.artist}</p>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => void toggleAudioPlayPause()}
            aria-label={isAudioPlaying ? 'Pause' : 'Play'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-800 transition-colors hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            {isAudioPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          </button>
          <button
            type="button"
            onClick={playNextTrack}
            aria-label="Next track"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <SkipForward className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={stopAudio}
            aria-label="Stop playback"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
