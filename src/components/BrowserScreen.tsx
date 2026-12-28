import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Clock,
  Download,
  ExternalLink,
  Globe,
  Home,
  Plus,
  RotateCw,
  ShieldAlert,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { BrowserTab } from '../types';
import { useApp } from '../context/AppContext';
import { formatDate, getSearchUrl, uid } from '../utils/format';

interface EmbedStatus {
  checkedUrl: string;
  embeddable: boolean;
  reason?: string;
  contentType?: string;
}

const HOME_URL = 'about:home';

function makeTab(url = HOME_URL): BrowserTab {
  return {
    id: uid('tab'),
    title: url === HOME_URL ? 'New Tab' : url,
    url,
    history: [url],
    historyIndex: 0,
  };
}

export const BrowserScreen: React.FC = () => {
  const {
    settings,
    bookmarks,
    history,
    addBookmark,
    removeBookmark,
    addHistoryEntry,
    removeHistoryEntry,
    clearBrowserHistory,
    startDownload,
    openDownloads,
    notify,
  } = useApp();

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [makeTab()]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const [addressInput, setAddressInput] = useState('');
  const [panel, setPanel] = useState<'none' | 'bookmarks' | 'history'>('none');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [embedStatus, setEmbedStatus] = useState<EmbedStatus | null>(null);
  const [checking, setChecking] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const isHome = !activeTab || activeTab.url === HOME_URL;
  const isBookmarked = !isHome && bookmarks.some((b) => b.url === activeTab.url);

  useEffect(() => {
    setAddressInput(activeTab.url === HOME_URL ? '' : activeTab.url);
    setEmbedStatus(null);
  }, [activeTab.id, activeTab.url]);

  const checkUrl = async (url: string) => {
    setChecking(true);
    try {
      const res = await fetch(`/api/browser/check?url=${encodeURIComponent(url)}`);
      const data = (await res.json()) as {
        embeddable?: boolean;
        reason?: string;
        contentType?: string;
      };
      setEmbedStatus({
        checkedUrl: url,
        embeddable: data.embeddable !== false,
        reason: data.reason,
        contentType: data.contentType,
      });
    } catch {
      setEmbedStatus({ checkedUrl: url, embeddable: true });
    } finally {
      setChecking(false);
    }
  };

  const navigate = (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;
    const url = getSearchUrl(trimmed, settings.searchEngine);
    let label = url;
    try {
      label = new URL(url).hostname;
    } catch {
      label = trimmed;
    }
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const sliced = t.history.slice(0, t.historyIndex + 1);
        return {
          ...t,
          title: label,
          url,
          history: [...sliced, url],
          historyIndex: sliced.length,
        };
      })
    );
    void addHistoryEntry(label, url);
    void checkUrl(url);
    setPanel('none');
  };

  const goBack = () => {
    if (activeTab.historyIndex <= 0) return;
    const nextIdx = activeTab.historyIndex - 1;
    const nextUrl = activeTab.history[nextIdx];
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, url: nextUrl, historyIndex: nextIdx } : t))
    );
    if (nextUrl !== HOME_URL) void checkUrl(nextUrl);
  };

  const goForward = () => {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const nextUrl = activeTab.history[nextIdx];
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, url: nextUrl, historyIndex: nextIdx } : t))
    );
    if (nextUrl !== HOME_URL) void checkUrl(nextUrl);
  };

  const goHome = () => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              title: 'New Tab',
              url: HOME_URL,
              history: [...t.history.slice(0, t.historyIndex + 1), HOME_URL],
              historyIndex: t.historyIndex + 1,
            }
          : t
      )
    );
  };

  const addTab = () => {
    const t = makeTab();
    setTabs((prev) => [...prev, t]);
    setActiveTabId(t.id);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      const fresh = makeTab();
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      return;
    }
    const idx = tabs.findIndex((t) => t.id === id);
    const nextTabs = tabs.filter((t) => t.id !== id);
    setTabs(nextTabs);
    if (id === activeTabId) {
      setActiveTabId(nextTabs[Math.max(0, idx - 1)].id);
    }
  };

  const toggleBookmark = async () => {
    if (isHome) return;
    const existing = bookmarks.find((b) => b.url === activeTab.url);
    if (existing) {
      await removeBookmark(existing.id);
      notify('Bookmark removed', 'info');
    } else {
      await addBookmark(activeTab.title, activeTab.url);
    }
  };

  const handleDownloadCurrent = async () => {
    if (isHome) {
      notify('Open or enter a direct file URL first', 'info');
      return;
    }
    await startDownload(activeTab.url);
    openDownloads();
  };

  return (
    <section className="flex h-full flex-col bg-zinc-50 dark:bg-[#0B0B10]">
      {/* Tab strip */}
      <div
        data-no-swipe="true"
        className="flex items-center gap-1 overflow-x-auto border-b border-zinc-200/80 bg-zinc-100/90 px-2 pt-2 no-scrollbar dark:border-zinc-800/80 dark:bg-[#111118]"
      >
        {tabs.map((tab) => {
          const active = tab.id === activeTab.id;
          return (
            <div
              key={tab.id}
              className={`flex min-w-[120px] max-w-[200px] items-center gap-2 rounded-t-xl px-3 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-[#171721] dark:text-zinc-100'
                  : 'text-zinc-500 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveTabId(tab.id)}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
              >
                <Globe className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span className="truncate">{tab.title}</span>
              </button>
              <button
                type="button"
                onClick={() => closeTab(tab.id)}
                aria-label={`Close tab ${tab.title}`}
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          onClick={addTab}
          aria-label="New tab"
          className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-200/80 bg-white px-2.5 py-2 dark:border-zinc-800/80 dark:bg-[#171721] sm:px-4">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={activeTab.historyIndex <= 0}
            onClick={goBack}
            aria-label="Back"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={activeTab.historyIndex >= activeTab.history.length - 1}
            onClick={goForward}
            aria-label="Forward"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            aria-label="Reload"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <RotateCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={goHome}
            aria-label="Home"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Home className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(addressInput);
          }}
          className="flex min-w-[180px] flex-1 items-center rounded-xl border border-zinc-200 bg-zinc-50 px-3 focus-within:border-violet-500 dark:border-zinc-700/80 dark:bg-[#0E0E15]"
        >
          <input
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder={`Search ${settings.searchEngine} or enter URL...`}
            className="h-9 flex-1 bg-transparent font-mono text-xs text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
          {!isHome && (
            <button
              type="button"
              onClick={() => void toggleBookmark()}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark page'}
              className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:text-violet-500"
            >
              <Star className={`h-4 w-4 ${isBookmarked ? 'fill-violet-500 text-violet-500' : ''}`} />
            </button>
          )}
        </form>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleDownloadCurrent()}
            title="Download URL"
            aria-label="Download current URL"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPanel(panel === 'bookmarks' ? 'none' : 'bookmarks')}
            title="Bookmarks"
            aria-label="Bookmarks"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
              panel === 'bookmarks'
                ? 'bg-violet-600/15 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <Bookmark className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPanel(panel === 'history' ? 'none' : 'history')}
            title="History"
            aria-label="History"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
              panel === 'history'
                ? 'bg-violet-600/15 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <Clock className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="relative flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto">
          {isHome ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/12 text-violet-600 dark:bg-violet-500/18 dark:text-violet-400">
                <Globe className="h-7 w-7" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Web Browser
              </h1>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                Enter a website address or search query. Sites that restrict embedding can be opened directly in a new browser tab or downloaded via the Download Manager.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigate(addressInput);
                }}
                className="mt-7 flex w-full gap-2"
              >
                <input
                  type="text"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder="https://example.com or search query"
                  className="h-12 flex-1 rounded-2xl border border-zinc-300 bg-white px-4 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:outline-none dark:border-zinc-700 dark:bg-[#13131A] dark:text-zinc-100"
                />
                <button
                  type="submit"
                  className="h-12 rounded-2xl bg-violet-600 px-6 text-sm font-medium text-white transition-colors hover:bg-violet-700 whitespace-nowrap"
                >
                  Go
                </button>
              </form>

              {bookmarks.length > 0 && (
                <div className="mt-10 w-full text-left">
                  <p className="mb-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">Bookmarks</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {bookmarks.slice(0, 8).map((bm) => (
                      <button
                        key={bm.id}
                        type="button"
                        onClick={() => navigate(bm.url)}
                        className="flex items-center gap-3 rounded-xl border border-zinc-200/80 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-violet-400 dark:border-zinc-800 dark:bg-[#13131A] dark:hover:border-violet-500/50"
                      >
                        <Bookmark className="h-4 w-4 shrink-0 text-violet-500" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {bm.title}
                          </p>
                          <p className="truncate font-mono text-[11px] text-zinc-400">{bm.url}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : embedStatus && embedStatus.checkedUrl === activeTab.url && !embedStatus.embeddable ? (
            <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Embedded view restricted by website
              </h2>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                {embedStatus.reason || 'This website does not permit loading inside an embedded frame.'} ULTRA PLAYER respects website security headers.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <a
                  href={activeTab.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-medium text-white hover:bg-violet-700"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Open in Browser Tab</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleDownloadCurrent()}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#13131A] dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Download className="h-4 w-4" />
                  <span>Download URL</span>
                </button>
              </div>
            </div>
          ) : (
            <iframe
              key={`${activeTab.id}-${activeTab.url}-${reloadNonce}`}
              src={activeTab.url}
              title={activeTab.title}
              sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
              referrerPolicy="no-referrer"
              className="h-full w-full border-0 bg-white"
            />
          )}
        </div>

        {/* Bookmarks / History slide-over drawer */}
        {panel !== 'none' && (
          <aside className="absolute inset-y-0 right-0 z-20 flex w-full max-w-xs flex-col border-l border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#13131A]">
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800">
              <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {panel === 'bookmarks' ? 'Bookmarks' : 'Browsing History'}
              </h3>
              <div className="flex items-center gap-1">
                {panel === 'history' && history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void clearBrowserHistory()}
                    className="rounded-lg px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-500/10"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPanel('none')}
                  aria-label="Close panel"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800/70">
              {panel === 'bookmarks' ? (
                bookmarks.length === 0 ? (
                  <p className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No bookmarks saved yet.
                  </p>
                ) : (
                  bookmarks.map((bm) => (
                    <div key={bm.id} className="flex items-center gap-2 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(bm.url)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {bm.title}
                        </p>
                        <p className="truncate font-mono text-[11px] text-zinc-400">{bm.url}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeBookmark(bm.id)}
                        aria-label="Remove bookmark"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )
              ) : history.length === 0 ? (
                <p className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  Your browsing history is empty.
                </p>
              ) : (
                history.map((h) => (
                  <div key={h.id} className="flex items-center gap-2 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => navigate(h.url)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {h.title}
                      </p>
                      <p className="truncate font-mono text-[11px] text-zinc-400">
                        {formatDate(h.visitedAt)} · {h.url}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeHistoryEntry(h.id)}
                      aria-label="Remove history entry"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
};
