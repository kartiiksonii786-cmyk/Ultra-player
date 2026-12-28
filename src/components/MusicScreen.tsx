import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ListMusic,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDuration } from '../utils/format';

type MusicSubTab = 'songs' | 'playlists' | 'queue';

export const MusicScreen: React.FC = () => {
  const {
    audioTracks,
    playlists,
    importingAudio,
    importAudioFiles,
    deleteAudioItem,
    createPlaylist,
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
    toggleShuffle,
    cycleRepeatMode,
    removeFromQueue,
    moveQueueItem,
    enqueueTrack,
    searchQuery,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [subTab, setSubTab] = useState<MusicSubTab>('songs');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [addMenuTrackId, setAddMenuTrackId] = useState<string | null>(null);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return audioTracks;
    return audioTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q)
    );
  }, [audioTracks, searchQuery]);

  const queueTracks = useMemo(
    () => queue.map((id) => audioTracks.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [queue, audioTracks]
  );

  const selectedPlaylist = playlists.find((p) => p.id === selectedPlaylistId) ?? null;

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    await createPlaylist(newPlaylistName.trim());
    setNewPlaylistName('');
  };

  return (
    <section className="mx-auto min-h-full max-w-7xl px-4 py-5 sm:px-6 lg:py-7">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void importAudioFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Music
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
            {audioTracks.length} {audioTracks.length === 1 ? 'track' : 'tracks'} · {playlists.length}{' '}
            {playlists.length === 1 ? 'playlist' : 'playlists'}
          </p>
        </div>

        <button
          type="button"
          disabled={importingAudio}
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[42px] items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white shadow-sm shadow-violet-600/20 transition-colors hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
        >
          <Upload className="h-4 w-4" />
          <span>{importingAudio ? 'Scanning...' : 'Add Audio'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Now Playing Stage */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 dark:border-zinc-800/80 dark:bg-[#13131A]">
            <div className="mx-auto mb-6 flex aspect-square max-w-[260px] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600/20 via-purple-600/10 to-zinc-200/50 dark:from-violet-600/25 dark:via-purple-900/20 dark:to-zinc-900">
              {currentTrack?.coverDataUrl ? (
                <img
                  src={currentTrack.coverDataUrl}
                  alt={currentTrack.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Music className="h-16 w-16 text-violet-600/60 dark:text-violet-400/70" />
              )}
            </div>

            <div className="text-center">
              <h2 className="truncate font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {currentTrack ? currentTrack.title : 'Nothing playing'}
              </h2>
              <p className="mt-1 truncate text-sm text-zinc-500 dark:text-zinc-400">
                {currentTrack ? `${currentTrack.artist} · ${currentTrack.album}` : 'Select a song from your library'}
              </p>
            </div>

            {/* Seek slider */}
            <div className="mt-6">
              <input
                type="range"
                min={0}
                max={Math.max(0.1, audioDuration)}
                step={0.1}
                value={Math.min(audioCurrentTime, audioDuration || 0)}
                onChange={(e) => seekAudio(Number(e.target.value))}
                disabled={!currentTrack}
                aria-label="Audio seek"
                className="up-slider w-full disabled:opacity-40"
              />
              <div className="mt-1.5 flex justify-between font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span>{formatDuration(audioCurrentTime)}</span>
                <span>{formatDuration(audioDuration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="mt-5 flex items-center justify-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Toggle shuffle"
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                  shuffle
                    ? 'bg-violet-600/15 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400'
                    : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                <Shuffle className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={playPrevTrack}
                aria-label="Previous track"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <SkipBack className="h-5 w-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={() => void toggleAudioPlayPause()}
                aria-label={isAudioPlaying ? 'Pause' : 'Play'}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-600 text-white shadow-lg shadow-violet-600/25 transition-colors hover:bg-violet-700"
              >
                {isAudioPlaying ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-6 w-6 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={playNextTrack}
                aria-label="Next track"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <SkipForward className="h-5 w-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={cycleRepeatMode}
                aria-label={`Repeat mode: ${repeatMode}`}
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                  repeatMode !== 'off'
                    ? 'bg-violet-600/15 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400'
                    : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                {repeatMode === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
              </button>
            </div>

            {/* Volume */}
            <div className="mt-6 flex items-center gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800/80">
              <Volume2 className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={audioVolume}
                onChange={(e) => setAudioVolume(Number(e.target.value))}
                aria-label="Music volume"
                className="up-slider flex-1"
              />
              <span className="w-9 text-right font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {Math.round(audioVolume * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Right: Songs / Playlists / Queue */}
        <div className="lg:col-span-7">
          <div className="mb-4 flex items-center gap-1 rounded-xl bg-zinc-200/70 p-1 dark:bg-zinc-800/80">
            {([
              ['songs', `Songs (${filteredTracks.length})`],
              ['playlists', `Playlists (${playlists.length})`],
              ['queue', `Queue (${queueTracks.length})`],
            ] as Array<[MusicSubTab, string]>).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`min-h-[38px] flex-1 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  subTab === id
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {subTab === 'songs' && (
            <>
              {audioTracks.length === 0 ? (
                <div className="flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-white/60 px-6 py-12 text-center dark:border-zinc-800 dark:bg-[#13131A]/70">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
                    <Music className="h-7 w-7" />
                  </div>
                  <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    No audio tracks yet
                  </h3>
                  <p className="mt-1.5 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
                    Import MP3, WAV, M4A, FLAC, or OGG files to play with background playback, playlists, queue management, and lock-screen controls.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-5 flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-medium text-white hover:bg-violet-700"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Select Audio Files</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:divide-zinc-800/80 dark:border-zinc-800/80 dark:bg-[#13131A]">
                  {filteredTracks.map((track) => {
                    const isCurrent = track.id === currentTrackId;
                    return (
                      <div
                        key={track.id}
                        className={`relative flex items-center gap-3 px-4 py-3 transition-colors ${
                          isCurrent ? 'bg-violet-600/8 dark:bg-violet-500/12' : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            void playTrack(
                              track.id,
                              filteredTracks.map((t) => t.id)
                            )
                          }
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                            {track.coverDataUrl ? (
                              <img
                                src={track.coverDataUrl}
                                alt={track.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : isCurrent && isAudioPlaying ? (
                              <Pause className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                            ) : (
                              <Play className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-sm font-semibold ${
                                isCurrent ? 'text-violet-600 dark:text-violet-400' : 'text-zinc-900 dark:text-zinc-100'
                              }`}
                            >
                              {track.title}
                            </p>
                            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                              {track.artist} · {track.album}
                            </p>
                          </div>
                        </button>

                        <span className="hidden font-mono text-xs text-zinc-400 dark:text-zinc-500 tabular-nums sm:inline">
                          {formatDuration(track.duration)}
                        </span>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => enqueueTrack(track.id)}
                            title="Add to queue"
                            aria-label={`Add ${track.title} to queue`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            <ListMusic className="h-4 w-4" />
                          </button>
                          {playlists.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setAddMenuTrackId(addMenuTrackId === track.id ? null : track.id)}
                              title="Add to playlist"
                              aria-label={`Add ${track.title} to playlist`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteAudioItem(track.id)}
                            aria-label={`Delete ${track.title}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {addMenuTrackId === track.id && (
                          <div className="absolute right-4 top-14 z-20 min-w-[180px] rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-700 dark:bg-[#1B1B25]">
                            <p className="px-2.5 py-1 text-[11px] font-medium text-zinc-400">Add to playlist</p>
                            {playlists.map((pl) => (
                              <button
                                key={pl.id}
                                type="button"
                                onClick={() => {
                                  void addTrackToPlaylist(pl.id, track.id);
                                  setAddMenuTrackId(null);
                                }}
                                className="flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                              >
                                {pl.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {subTab === 'playlists' && (
            <div className="space-y-4">
              <form onSubmit={(e) => void handleCreatePlaylist(e)} className="flex gap-2">
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="New playlist name..."
                  className="h-11 flex-1 rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:outline-none dark:border-zinc-800 dark:bg-[#13131A] dark:text-zinc-100"
                />
                <button
                  type="submit"
                  className="flex h-11 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-700 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create</span>
                </button>
              </form>

              {playlists.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 p-10 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-[#13131A]/70 dark:text-zinc-400">
                  Create a playlist above to organize your tracks.
                </div>
              ) : (
                <div className="space-y-3">
                  {playlists.map((pl) => {
                    const isOpen = selectedPlaylist?.id === pl.id;
                    const plTracks = pl.trackIds
                      .map((id) => audioTracks.find((t) => t.id === id))
                      .filter((t): t is NonNullable<typeof t> => Boolean(t));

                    return (
                      <div
                        key={pl.id}
                        className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800/80 dark:bg-[#13131A]"
                      >
                        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPlaylistId(isOpen ? null : pl.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                              {pl.name}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                              {plTracks.length} {plTracks.length === 1 ? 'track' : 'tracks'}
                            </p>
                          </button>
                          <div className="flex items-center gap-1">
                            {plTracks.length > 0 && (
                              <button
                                type="button"
                                onClick={() => void playTrack(plTracks[0].id, plTracks.map((t) => t.id))}
                                className="flex h-9 items-center gap-1.5 rounded-lg bg-violet-600/12 px-3 text-xs font-medium text-violet-600 hover:bg-violet-600/20 dark:bg-violet-500/20 dark:text-violet-300"
                              >
                                <Play className="h-3.5 w-3.5 fill-current" />
                                Play
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void deletePlaylist(pl.id)}
                              aria-label={`Delete playlist ${pl.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="divide-y divide-zinc-100 border-t border-zinc-100 dark:divide-zinc-800/80 dark:border-zinc-800/80">
                            {plTracks.length === 0 ? (
                              <p className="px-4 py-4 text-xs text-zinc-500 dark:text-zinc-400">
                                Use the + icon on any track in Songs to add it here.
                              </p>
                            ) : (
                              plTracks.map((t) => (
                                <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                                  <button
                                    type="button"
                                    onClick={() => void playTrack(t.id, plTracks.map((x) => x.id))}
                                    className="min-w-0 flex-1 text-left"
                                  >
                                    <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                      {t.title}
                                    </p>
                                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{t.artist}</p>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void removeTrackFromPlaylist(pl.id, t.id)}
                                    aria-label={`Remove ${t.title} from ${pl.name}`}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {subTab === 'queue' && (
            <>
              {queueTracks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 p-10 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-[#13131A]/70 dark:text-zinc-400">
                  Play a song or add tracks to populate the playback queue.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:divide-zinc-800/80 dark:border-zinc-800/80 dark:bg-[#13131A]">
                  {queueTracks.map((track, idx) => (
                    <div
                      key={`${track.id}-${idx}`}
                      className={`flex items-center gap-3 px-4 py-3 ${
                        track.id === currentTrackId ? 'bg-violet-600/8 dark:bg-violet-500/12' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void playTrack(track.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {track.title}
                        </p>
                        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                          {track.artist} · {formatDuration(track.duration)}
                        </p>
                      </button>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveQueueItem(idx, idx - 1)}
                          aria-label="Move up"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === queueTracks.length - 1}
                          onClick={() => moveQueueItem(idx, idx + 1)}
                          aria-label="Move down"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromQueue(track.id)}
                          aria-label={`Remove ${track.title} from queue`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};
