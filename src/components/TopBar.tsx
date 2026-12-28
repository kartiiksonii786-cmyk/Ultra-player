import React, { useEffect, useRef } from 'react';
import { Download, Folder, Search, Settings, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const TopBar: React.FC = () => {
  const {
    activeTab,
    searchQuery,
    setSearchQuery,
    isSearchOpen,
    setIsSearchOpen,
    openFileManager,
    openDownloads,
    openSettings,
    activeDownloadCount,
  } = useApp();

  const inputRef = useRef<HTMLInputElement | null>(null);
  const canSearch = activeTab === 'videos' || activeTab === 'music';

  useEffect(() => {
    if (isSearchOpen && canSearch) {
      inputRef.current?.focus();
    }
  }, [isSearchOpen, canSearch]);

  useEffect(() => {
    if (!canSearch && isSearchOpen) {
      setIsSearchOpen(false);
    }
  }, [canSearch, isSearchOpen, setIsSearchOpen]);

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-zinc-200/80 bg-white/85 px-3 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111118]/85 sm:px-6">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3">
        {isSearchOpen && canSearch ? (
          <div className="flex flex-1 items-center gap-2">
            <Search className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeTab === 'videos' ? 'Search videos...' : 'Search songs, artists, albums...'}
              className="h-9 flex-1 bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setIsSearchOpen(false);
              }}
              aria-label="Close search"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-600 text-white shadow-sm shadow-violet-600/30">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M7.5 4.75a1 1 0 0 1 1.52-.85l11 6.75a1 1 0 0 1 0 1.7l-11 6.75A1 1 0 0 1 7.5 18.25V4.75Z" />
                </svg>
              </div>
              <span className="font-display text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                ULTRA PLAYER
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {canSearch && (
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(true)}
                  aria-label="Search library"
                  title="Search"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-zinc-300 dark:hover:bg-zinc-800/80 dark:hover:text-white"
                >
                  <Search className="h-[19px] w-[19px]" />
                </button>
              )}
              <button
                type="button"
                onClick={openFileManager}
                aria-label="File Manager"
                title="File Manager"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-zinc-300 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                <Folder className="h-[19px] w-[19px]" />
              </button>
              <button
                type="button"
                onClick={openDownloads}
                aria-label="Downloads"
                title="Downloads"
                className="relative flex h-11 w-11 items-center justify-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-zinc-300 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                <Download className="h-[19px] w-[19px]" />
                {activeDownloadCount > 0 && (
                  <span className="absolute right-2 top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-violet-600 px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                    {activeDownloadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={openSettings}
                aria-label="Settings"
                title="Settings"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-zinc-300 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                <Settings className="h-[19px] w-[19px]" />
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
};
