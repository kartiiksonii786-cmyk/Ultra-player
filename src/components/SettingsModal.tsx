import React, { useEffect, useState } from 'react';
import { Download, Monitor, Moon, Sun, Trash2, X } from 'lucide-react';
import type { SearchEngine, ThemeMode } from '../types';
import { useApp } from '../context/AppContext';
import { formatBytes } from '../utils/format';
import { db } from '../utils/storage';

export const SettingsModal: React.FC = () => {
  const {
    activeModal,
    closeModal,
    settings,
    updateSettings,
    bookmarks,
    removeBookmark,
    clearBrowserHistory,
    refreshLibrary,
    notify,
  } = useApp();

  const [storage, setStorage] = useState<{
    videos: number;
    audio: number;
    files: number;
    vault: number;
    quota?: number;
    usage?: number;
  } | null>(null);
  const [confirmClearCache, setConfirmClearCache] = useState(false);
  const [androidManifest, setAndroidManifest] = useState<{ files: string[]; totalFiles: number } | null>(null);
  const [showProjectFiles, setShowProjectFiles] = useState(false);

  useEffect(() => {
    if (activeModal !== 'settings') return;
    void db.getStorageBreakdown().then(setStorage);
    void fetch('/api/android-project/manifest')
      .then((r) => r.json())
      .then((data) => setAndroidManifest(data as { files: string[]; totalFiles: number }))
      .catch(() => {});
  }, [activeModal]);

  if (activeModal !== 'settings') return null;

  const handleClearCache = async () => {
    await db.clearNonVaultCaches();
    await refreshLibrary();
    setStorage(await db.getStorageBreakdown());
    setConfirmClearCache(false);
    notify('Cleared browsing history and cached video thumbnails', 'success');
  };

  return (
    <div
      data-no-swipe="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-zinc-200 bg-[#F6F6F9] shadow-2xl dark:border-zinc-800 dark:bg-[#0F0F16] sm:h-[85vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-3.5 dark:border-zinc-800 dark:bg-[#13131A]">
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
            Settings
          </h2>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close Settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* Appearance */}
          <section className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-[#13131A]">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Appearance
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['dark', 'Dark', Moon],
                ['light', 'Light', Sun],
                ['system', 'System', Monitor],
              ] as Array<[ThemeMode, string, React.ComponentType<{ className?: string }>]>).map(
                ([mode, label, Icon]) => {
                  const active = settings.theme === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateSettings({ theme: mode })}
                      className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-xs font-medium transition-colors ${
                        active
                          ? 'border-violet-600 bg-violet-600/10 text-violet-700 dark:border-violet-500 dark:bg-violet-500/20 dark:text-violet-300'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </button>
                  );
                }
              )}
            </div>
          </section>

          {/* Playback */}
          <section className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-[#13131A]">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Playback
            </h3>
            <label className="flex items-center justify-between gap-3 py-1 text-sm text-zinc-700 dark:text-zinc-300">
              <span>Default video speed</span>
              <select
                value={settings.defaultPlaybackRate}
                onChange={(e) => updateSettings({ defaultPlaybackRate: Number(e.target.value) })}
                className="h-9 rounded-xl border border-zinc-200 bg-transparent px-3 font-mono text-xs dark:border-zinc-700 dark:bg-[#0F0F16]"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                  <option key={s} value={s}>
                    {s}x
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-3 py-1 text-sm text-zinc-700 dark:text-zinc-300">
              <span>Resume playback position</span>
              <input
                type="checkbox"
                checked={settings.resumePlaybackPosition}
                onChange={(e) => updateSettings({ resumePlaybackPosition: e.target.checked })}
                className="h-4 w-4 accent-violet-600"
              />
            </label>
            <label className="flex items-center justify-between gap-3 py-1 text-sm text-zinc-700 dark:text-zinc-300">
              <span>Autoplay next video</span>
              <input
                type="checkbox"
                checked={settings.autoplayNextVideo}
                onChange={(e) => updateSettings({ autoplayNextVideo: e.target.checked })}
                className="h-4 w-4 accent-violet-600"
              />
            </label>
          </section>

          {/* Browser */}
          <section className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-[#13131A]">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Browser
            </h3>
            <label className="flex items-center justify-between gap-3 py-1 text-sm text-zinc-700 dark:text-zinc-300">
              <span>Default search engine</span>
              <select
                value={settings.searchEngine}
                onChange={(e) => updateSettings({ searchEngine: e.target.value as SearchEngine })}
                className="h-9 rounded-xl border border-zinc-200 bg-transparent px-3 text-xs dark:border-zinc-700 dark:bg-[#0F0F16]"
              >
                <option value="google">Google</option>
                <option value="duckduckgo">DuckDuckGo</option>
                <option value="bing">Bing</option>
              </select>
            </label>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-sm text-zinc-700 dark:text-zinc-300">Browsing history</span>
              <button
                type="button"
                onClick={() => void clearBrowserHistory()}
                className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Clear History
              </button>
            </div>
            {bookmarks.length > 0 && (
              <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <p className="mb-2 text-xs font-medium text-zinc-500">Saved bookmarks ({bookmarks.length})</p>
                <div className="max-h-36 space-y-1.5 overflow-y-auto">
                  {bookmarks.map((bm) => (
                    <div key={bm.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-zinc-700 dark:text-zinc-300">{bm.title}</span>
                      <button
                        type="button"
                        onClick={() => void removeBookmark(bm.id)}
                        aria-label={`Delete bookmark ${bm.title}`}
                        className="text-zinc-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Privacy */}
          <section className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-[#13131A]">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Vault Privacy
            </h3>
            <label className="flex items-center justify-between gap-3 py-1 text-sm text-zinc-700 dark:text-zinc-300">
              <span>Lock automatically when leaving Vault</span>
              <input
                type="checkbox"
                checked={settings.autoLockOnLeaveVault}
                onChange={(e) => updateSettings({ autoLockOnLeaveVault: e.target.checked })}
                className="h-4 w-4 accent-violet-600"
              />
            </label>
            <label className="flex items-center justify-between gap-3 py-1 text-sm text-zinc-700 dark:text-zinc-300">
              <span>Inactivity lock timer</span>
              <select
                value={settings.vaultInactivitySeconds}
                onChange={(e) => updateSettings({ vaultInactivitySeconds: Number(e.target.value) })}
                className="h-9 rounded-xl border border-zinc-200 bg-transparent px-3 text-xs dark:border-zinc-700 dark:bg-[#0F0F16]"
              >
                <option value={30}>30 seconds</option>
                <option value={60}>1 minute</option>
                <option value={120}>2 minutes</option>
                <option value={300}>5 minutes</option>
                <option value={0}>Never</option>
              </select>
            </label>
          </section>

          {/* Storage */}
          <section className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-[#13131A]">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Storage
            </h3>
            {storage && (
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900/70">
                  <p className="text-zinc-500">Videos</p>
                  <p className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {formatBytes(storage.videos)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900/70">
                  <p className="text-zinc-500">Music</p>
                  <p className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {formatBytes(storage.audio)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900/70">
                  <p className="text-zinc-500">Files &amp; DL</p>
                  <p className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {formatBytes(storage.files)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900/70">
                  <p className="text-zinc-500">Vault</p>
                  <p className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {formatBytes(storage.vault)}
                  </p>
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {storage?.quota ? `Browser quota: ${formatBytes(storage.usage || 0)} used of ${formatBytes(storage.quota)}` : 'Stored locally in IndexedDB'}
              </p>
              {confirmClearCache ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleClearCache()}
                    className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearCache(false)}
                    className="rounded-xl px-2.5 py-1.5 text-xs text-zinc-500"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearCache(true)}
                  className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Clear Cache
                </button>
              )}
            </div>
          </section>

          {/* Android Studio Export */}
          <section className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-[#13131A]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Android Studio Project (Kotlin / Jetpack Compose)
                </h3>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Download Gradle Kotlin DSL, Media3 ExoPlayer, Room, Keystore AES-GCM, and APK Installer source code ({androidManifest?.totalFiles || 16} files).
                </p>
              </div>
              <a
                href="/api/android-project"
                download="UltraPlayer-AndroidStudio.zip"
                className="flex min-h-[40px] items-center gap-2 rounded-xl bg-violet-600 px-4 text-xs font-medium text-white hover:bg-violet-700 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download ZIP</span>
              </a>
            </div>
            {androidManifest && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowProjectFiles((s) => !s)}
                  className="text-xs font-medium text-violet-600 hover:underline dark:text-violet-400"
                >
                  {showProjectFiles ? 'Hide project files' : 'View included files'}
                </button>
                {showProjectFiles && (
                  <pre className="mt-2 max-h-48 overflow-auto rounded-xl bg-zinc-100 p-3 font-mono text-[11px] leading-relaxed text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    {androidManifest.files.join('\n')}
                  </pre>
                )}
              </div>
            )}
          </section>

          {/* About */}
          <section className="space-y-2 rounded-2xl border border-zinc-200/80 bg-white p-4 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#13131A] dark:text-zinc-400">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              About ULTRA PLAYER
            </h3>
            <p>Version 1.0.0</p>
            <p>
              Privacy Policy: All videos, audio files, playlists, bookmarks, history, files, and encrypted vault entries remain stored locally on your device. Private Vault payloads and metadata are encrypted with Web Crypto AES-256-GCM before storage.
            </p>
            <p>
              Open-Source Licenses: React, TypeScript, Tailwind CSS, Vite, Lucide Icons, Express, JSZip.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
