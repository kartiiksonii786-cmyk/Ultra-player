import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Clapperboard, FolderPlus, Play, Trash2, Upload } from 'lucide-react';
import type { SortOption } from '../types';
import { useApp } from '../context/AppContext';
import { formatBytes, formatDate, formatDuration } from '../utils/format';

export const VideosScreen: React.FC = () => {
  const {
    videos,
    importingVideos,
    importVideoFiles,
    deleteVideoItem,
    openVideoPlayer,
    searchQuery,
    settings,
    updateSettings,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sort = settings.defaultSort;

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q ? videos.filter((v) => v.name.toLowerCase().includes(q)) : videos;
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'size') return b.size - a.size;
      return (b.lastPlayedAt || b.addedAt) - (a.lastPlayedAt || a.addedAt);
    });
  }, [videos, searchQuery, sort]);

  const handleSortChange = (next: SortOption) => {
    updateSettings({ defaultSort: next });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void importVideoFiles(e.dataTransfer.files);
    }
  };

  return (
    <section
      className={`mx-auto min-h-full max-w-7xl px-4 py-5 sm:px-6 lg:py-7 ${
        isDragging ? 'ring-2 ring-inset ring-violet-500 bg-violet-500/5' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void importVideoFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Videos
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
            {videos.length} {videos.length === 1 ? 'item' : 'items'} in local library
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-zinc-200/70 p-1 dark:bg-zinc-800/80">
            <ArrowUpDown className="ml-2 mr-1 h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            {(['date', 'name', 'size'] as SortOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleSortChange(opt)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  sort === opt
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={importingVideos}
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[42px] items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white shadow-sm shadow-violet-600/20 transition-colors hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
          >
            <FolderPlus className="h-4 w-4" />
            <span>{importingVideos ? 'Importing...' : 'Add Videos'}</span>
          </button>
        </div>
      </div>

      {/* Empty state */}
      {videos.length === 0 ? (
        <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-white/60 px-6 py-14 text-center dark:border-zinc-800 dark:bg-[#13131A]/70">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-600/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
            <Clapperboard className="h-8 w-8" />
          </div>
          <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Your video library is empty
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            Import local MP4, WebM, MOV, or MKV files to generate thumbnails, track playback positions, and watch in full screen with brightness and speed controls.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-6 flex min-h-[46px] items-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-medium text-white transition-colors hover:bg-violet-700"
          >
            <Upload className="h-4 w-4" />
            <span>Select Local Videos</span>
          </button>
          <p className="mt-3 text-xs text-zinc-400 dark:text-zinc-500">
            Or drag and drop video files anywhere on this screen
          </p>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#13131A]">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No videos match "{searchQuery}".
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredVideos.map((video) => {
            const resumePct =
              video.duration > 0 && video.position > 2
                ? Math.min(100, Math.round((video.position / video.duration) * 100))
                : 0;

            return (
              <article
                key={video.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white transition-colors hover:border-violet-400/60 dark:border-zinc-800/80 dark:bg-[#13131A] dark:hover:border-violet-500/50"
              >
                <button
                  type="button"
                  onClick={() => openVideoPlayer(video.id)}
                  className="relative aspect-video w-full overflow-hidden bg-zinc-900 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  {video.thumbnailDataUrl ? (
                    <img
                      src={video.thumbnailDataUrl}
                      alt={video.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-900 text-zinc-500">
                      <Clapperboard className="h-8 w-8" />
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-100" />

                  <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-600/95 text-white shadow-lg">
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </span>
                  </span>

                  <span className="absolute bottom-2.5 right-2.5 font-mono text-xs font-medium text-white tabular-nums drop-shadow">
                    {formatDuration(video.duration)}
                  </span>

                  {resumePct > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/25">
                      <div className="h-full bg-violet-500" style={{ width: `${resumePct}%` }} />
                    </div>
                  )}
                </button>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <button
                    type="button"
                    onClick={() => openVideoPlayer(video.id)}
                    className="min-w-0 text-left"
                  >
                    <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {video.name}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      <span>{formatBytes(video.size)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(video.addedAt)}</span>
                      {resumePct > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-violet-600 dark:text-violet-400">
                            Resume {formatDuration(video.position)}
                          </span>
                        </>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center justify-between border-t border-zinc-100 pt-2.5 dark:border-zinc-800/80">
                    <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                      {video.width && video.height ? `${video.width}×${video.height}` : video.mimeType.replace('video/', '').toUpperCase()}
                    </span>

                    {confirmDeleteId === video.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void deleteVideoItem(video.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(video.id)}
                        aria-label={`Delete ${video.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
