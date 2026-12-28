import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import type { MainTab } from './types';
import { AppProvider, useApp } from './context/AppContext';
import { TopBar } from './components/TopBar';
import { SwipePager } from './components/SwipePager';
import { BottomNav } from './components/BottomNav';
import { MiniPlayer } from './components/MiniPlayer';
import { VideosScreen } from './components/VideosScreen';
import { MusicScreen } from './components/MusicScreen';
import { BrowserScreen } from './components/BrowserScreen';
import { VaultScreen } from './components/VaultScreen';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { FileManagerModal } from './components/FileManagerModal';
import { DownloadsModal } from './components/DownloadsModal';
import { SettingsModal } from './components/SettingsModal';

const TAB_ORDER: MainTab[] = ['videos', 'music', 'browser', 'vault'];

const AppShell: React.FC = () => {
  const { activeTab, setActiveTab, activeModal, playingVideoId, toasts, dismissToast } = useApp();
  const activeIndex = TAB_ORDER.indexOf(activeTab);

  // Allow keyboard left/right arrow navigation when not inside an input/modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeModal || playingVideoId) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.altKey && e.key === 'ArrowRight' && activeIndex < TAB_ORDER.length - 1) {
        setActiveTab(TAB_ORDER[activeIndex + 1]);
      } else if (e.altKey && e.key === 'ArrowLeft' && activeIndex > 0) {
        setActiveTab(TAB_ORDER[activeIndex - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, activeModal, playingVideoId, setActiveTab]);

  return (
    <div className="flex h-full flex-col bg-[#F6F6F9] text-zinc-900 dark:bg-[#0B0B10] dark:text-zinc-100">
      <TopBar />

      <SwipePager
        activeIndex={activeIndex}
        onIndexChange={(idx) => setActiveTab(TAB_ORDER[idx])}
        disabled={Boolean(activeModal || playingVideoId)}
      >
        <VideosScreen />
        <MusicScreen />
        <BrowserScreen />
        <VaultScreen />
      </SwipePager>

      <MiniPlayer />
      <BottomNav />

      <VideoPlayerModal />
      <FileManagerModal />
      <DownloadsModal />
      <SettingsModal />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-[80] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-medium shadow-lg ${
                t.tone === 'error'
                  ? 'bg-red-600 text-white'
                  : t.tone === 'success'
                  ? 'bg-zinc-900 text-white dark:bg-violet-600'
                  : 'bg-zinc-800 text-zinc-100'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
