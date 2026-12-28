import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FolderOpen,
  Pause,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatBytes, formatDate, formatSpeed, triggerBrowserDownload } from '../utils/format';
import { db } from '../utils/storage';

export const DownloadsModal: React.FC = () => {
  const {
    activeModal,
    closeModal,
    downloads,
    downloadSpeeds,
    startDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    deleteDownloadRecord,
    openFileManager,
    notify,
  } = useApp();

  const [urlInput, setUrlInput] = useState('');
  const [filenameInput, setFilenameInput] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (activeModal !== 'downloads') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    await startDownload(urlInput.trim(), filenameInput.trim() || undefined);
    setUrlInput('');
    setFilenameInput('');
  };

  const handleSaveToDevice = async (fileId?: string) => {
    if (!fileId) {
      notify('Downloaded file is no longer in storage', 'error');
      return;
    }
    const record = await db.getFile(fileId);
    if (!record) {
      notify('File could not be found', 'error');
      return;
    }
    triggerBrowserDownload(record.blob, record.name);
  };

  const active = downloads.filter((d) => d.status === 'downloading' || d.status === 'paused');
  const completed = downloads.filter((d) => d.status === 'completed');
  const failed = downloads.filter((d) => d.status === 'failed' || d.status === 'cancelled');

  return (
    <div
      data-no-swipe="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-zinc-200 bg-[#F6F6F9] shadow-2xl dark:border-zinc-800 dark:bg-[#0F0F16] sm:h-[82vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-3.5 dark:border-zinc-800 dark:bg-[#13131A]">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
              Downloads
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Saved directly to the Downloads folder in File Manager
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close Downloads"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* New download form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col gap-2 border-b border-zinc-200 bg-white px-5 py-4 dark:border-zinc-800 dark:bg-[#13131A]/80 sm:flex-row"
        >
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/file.mp4"
            required
            className="h-10 flex-1 rounded-xl border border-zinc-300 bg-transparent px-3.5 font-mono text-xs text-zinc-900 placeholder:font-sans focus:border-violet-500 focus:outline-none dark:border-zinc-700 dark:text-zinc-100"
          />
          <input
            type="text"
            value={filenameInput}
            onChange={(e) => setFilenameInput(e.target.value)}
            placeholder="Filename (optional)"
            className="h-10 rounded-xl border border-zinc-300 bg-transparent px-3 text-xs text-zinc-900 focus:border-violet-500 focus:outline-none dark:border-zinc-700 dark:text-zinc-100 sm:w-40"
          />
          <button
            type="submit"
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-medium text-white hover:bg-violet-700 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
        </form>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {downloads.length === 0 ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white/50 p-8 text-center dark:border-zinc-800 dark:bg-[#13131A]/60">
              <Download className="mb-3 h-9 w-9 text-zinc-400" />
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No downloads yet</p>
              <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                Paste a direct public http/https file URL above or tap Download inside the built-in browser.
              </p>
            </div>
          ) : (
            <>
              {active.length > 0 && (
                <div>
                  <h3 className="mb-2.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    Active ({active.length})
                  </h3>
                  <div className="space-y-2.5">
                    {active.map((dl) => {
                      const pct =
                        dl.totalBytes > 0
                          ? Math.min(100, Math.round((dl.receivedBytes / dl.totalBytes) * 100))
                          : 0;
                      const speed = downloadSpeeds[dl.id]?.bytesPerSec || 0;
                      return (
                        <div
                          key={dl.id}
                          className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#13131A]"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                {dl.filename}
                              </p>
                              <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                                {formatBytes(dl.receivedBytes)}
                                {dl.totalBytes > 0 ? ` / ${formatBytes(dl.totalBytes)} (${pct}%)` : ''}
                                {speed > 0 ? ` · ${formatSpeed(speed)}` : dl.status === 'paused' ? ' · Paused' : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              {dl.status === 'downloading' ? (
                                <button
                                  type="button"
                                  onClick={() => pauseDownload(dl.id)}
                                  aria-label="Pause download"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                >
                                  <Pause className="h-4 w-4" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void resumeDownload(dl.id)}
                                  aria-label="Resume download"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-violet-600 hover:bg-violet-500/10"
                                >
                                  <Play className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void cancelDownload(dl.id)}
                                aria-label="Cancel download"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div
                              className="h-full rounded-full bg-violet-600 transition-[width] duration-150"
                              style={{ width: dl.totalBytes > 0 ? `${pct}%` : '45%' }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {completed.length > 0 && (
                <div>
                  <h3 className="mb-2.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    Completed ({completed.length})
                  </h3>
                  <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#13131A]">
                    {completed.map((dl) => (
                      <div key={dl.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {dl.filename}
                          </p>
                          <p className="text-xs text-zinc-500 tabular-nums">
                            {formatBytes(dl.totalBytes || dl.receivedBytes)} · {formatDate(dl.completedAt || dl.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openFileManager()}
                            title="Open in File Manager"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <FolderOpen className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveToDevice(dl.fileId)}
                            title="Save to device"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {confirmDeleteId === dl.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  void deleteDownloadRecord(dl.id, true);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-medium text-white"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg px-1.5 py-1 text-[11px] text-zinc-500"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(dl.id)}
                              aria-label="Delete download"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {failed.length > 0 && (
                <div>
                  <h3 className="mb-2.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    Failed &amp; Cancelled ({failed.length})
                  </h3>
                  <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#13131A]">
                    {failed.map((dl) => (
                      <div key={dl.id} className="flex items-center gap-3 px-4 py-3">
                        <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {dl.filename}
                          </p>
                          <p className="truncate text-xs text-red-500">
                            {dl.status === 'cancelled' ? 'Cancelled' : dl.error || 'Download failed'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteDownloadRecord(dl.id, false)}
                          aria-label="Remove entry"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
