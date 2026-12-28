import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Copy,
  Download,
  FileText,
  Film,
  Folder,
  FolderInput,
  FolderPlus,
  Image as ImageIcon,
  Music,
  Package,
  Pencil,
  Search,
  Share2,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SortOption, VirtualFileMeta } from '../types';
import { useApp } from '../context/AppContext';
import {
  formatBytes,
  formatDate,
  isApkFilename,
  isPdfFile,
  isTextFile,
  triggerBrowserDownload,
} from '../utils/format';
import { db } from '../utils/storage';

export const FileManagerModal: React.FC = () => {
  const {
    activeModal,
    closeModal,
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
    notify,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [viewMode, setViewMode] = useState<'browse' | 'apk'>('browse');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('name');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  const [renaming, setRenaming] = useState<{ type: 'file' | 'folder'; id: string; value: string } | null>(null);
  const [moveCopyTarget, setMoveCopyTarget] = useState<{ mode: 'move' | 'copy'; file: VirtualFileMeta } | null>(null);
  const [apkDetails, setApkDetails] = useState<VirtualFileMeta | null>(null);

  const [preview, setPreview] = useState<{
    file: VirtualFileMeta;
    url: string;
    textContent?: string;
  } | null>(null);

  const breadcrumbs = useMemo(() => {
    const trail: Array<{ id: string | null; name: string }> = [];
    let cursor = currentFolderId;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      const found = folders.find((f) => f.id === cursor);
      if (!found) break;
      trail.unshift({ id: found.id, name: found.name });
      cursor = found.parentId;
    }
    return [{ id: null, name: 'Storage' }, ...trail];
  }, [currentFolderId, folders]);

  const visibleFolders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return folders
      .filter((f) => f.parentId === currentFolderId && (!q || f.name.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [folders, currentFolderId, search]);

  const visibleFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base =
      viewMode === 'apk'
        ? files.filter((f) => isApkFilename(f.name))
        : files.filter((f) => f.folderId === currentFolderId);
    const filtered = q ? base.filter((f) => f.name.toLowerCase().includes(q)) : base;
    return [...filtered].sort((a, b) => {
      if (sort === 'size') return b.size - a.size;
      if (sort === 'date') return b.updatedAt - a.updatedAt;
      return a.name.localeCompare(b.name);
    });
  }, [files, viewMode, currentFolderId, search, sort]);

  const apkCount = useMemo(() => files.filter((f) => isApkFilename(f.name)).length, [files]);

  if (activeModal !== 'files') return null;

  const openFilePreview = async (file: VirtualFileMeta) => {
    if (isApkFilename(file.name)) {
      setApkDetails(file);
      return;
    }
    const record = await db.getFile(file.id);
    if (!record) {
      notify('File could not be loaded', 'error');
      return;
    }
    const url = URL.createObjectURL(record.blob);
    let textContent: string | undefined;
    if (isTextFile(file.name, file.mimeType)) {
      textContent = await record.blob.text();
    }
    setPreview({ file, url, textContent });
  };

  const closePreview = () => {
    setPreview((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const handleShare = async (fileMeta: VirtualFileMeta) => {
    const record = await db.getFile(fileMeta.id);
    if (!record) return;
    const shareFile = new File([record.blob], record.name, { type: record.mimeType });
    if (navigator.share && navigator.canShare?.({ files: [shareFile] })) {
      try {
        await navigator.share({ files: [shareFile], title: record.name });
        return;
      } catch {
        // user cancelled share
        return;
      }
    }
    triggerBrowserDownload(record.blob, record.name);
    notify('Saved file for sharing', 'info');
  };

  const handleDownloadFile = async (fileMeta: VirtualFileMeta) => {
    const record = await db.getFile(fileMeta.id);
    if (!record) return;
    triggerBrowserDownload(record.blob, record.name);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await createFolder(newFolderName.trim(), currentFolderId);
    setNewFolderName('');
    setShowNewFolder(false);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renaming || !renaming.value.trim()) return;
    if (renaming.type === 'folder') {
      await renameFolder(renaming.id, renaming.value.trim());
    } else {
      await renameFileItem(renaming.id, renaming.value.trim());
    }
    setRenaming(null);
  };

  const iconForFile = (file: VirtualFileMeta) => {
    if (isApkFilename(file.name)) return Package;
    if (file.mimeType.startsWith('image/')) return ImageIcon;
    if (file.mimeType.startsWith('video/')) return Film;
    if (file.mimeType.startsWith('audio/')) return Music;
    return FileText;
  };

  return (
    <div
      data-no-swipe="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void importGeneralFiles(e.target.files, currentFolderId);
            e.target.value = '';
          }
        }}
      />

      <div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-zinc-200 bg-[#F6F6F9] shadow-2xl dark:border-zinc-800 dark:bg-[#0F0F16] sm:h-[86vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-[#13131A] sm:px-6">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
              File Manager
            </h2>
            <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setViewMode('browse')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'browse'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Files
              </button>
              <button
                type="button"
                onClick={() => setViewMode('apk')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium tabular-nums ${
                  viewMode === 'apk'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                APK ({apkCount})
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            aria-label="Close File Manager"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 bg-white/80 px-4 py-2.5 dark:border-zinc-800/80 dark:bg-[#13131A]/70 sm:px-6">
          {viewMode === 'browse' ? (
            <div className="flex min-w-0 flex-wrap items-center gap-1 text-xs">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.id ?? 'root'}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />}
                  <button
                    type="button"
                    onClick={() => setCurrentFolderId(crumb.id)}
                    className={`rounded-lg px-2 py-1 font-medium ${
                      idx === breadcrumbs.length - 1
                        ? 'text-violet-600 dark:text-violet-400'
                        : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Detected Android APK packages stored in this app
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 dark:border-zinc-700 dark:bg-[#0E0E15]">
              <Search className="h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="h-8 w-28 bg-transparent text-xs text-zinc-900 focus:outline-none dark:text-zinc-100 sm:w-40"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              aria-label="Sort files"
              className="h-8 rounded-xl border border-zinc-200 bg-white px-2 text-xs text-zinc-700 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E15] dark:text-zinc-200"
            >
              <option value="name">Name</option>
              <option value="date">Date</option>
              <option value="size">Size</option>
            </select>

            {viewMode === 'browse' && (
              <button
                type="button"
                onClick={() => setShowNewFolder((s) => !s)}
                className="flex h-8 items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#0E0E15] dark:text-zinc-200"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Folder</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-8 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-xs font-medium text-white hover:bg-violet-700"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import</span>
            </button>
          </div>
        </div>

        {/* New folder form */}
        {showNewFolder && (
          <form
            onSubmit={(e) => void handleCreateFolder(e)}
            className="flex items-center gap-2 border-b border-zinc-200 bg-violet-500/5 px-4 py-2.5 dark:border-zinc-800 sm:px-6"
          >
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name..."
              className="h-9 flex-1 rounded-xl border border-zinc-300 bg-white px-3 text-xs focus:border-violet-500 focus:outline-none dark:border-zinc-700 dark:bg-[#13131A]"
            />
            <button
              type="submit"
              className="h-9 rounded-xl bg-violet-600 px-3.5 text-xs font-medium text-white"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowNewFolder(false)}
              className="h-9 rounded-xl px-3 text-xs text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
          </form>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {viewMode === 'browse' && visibleFolders.length === 0 && visibleFiles.length === 0 ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white/50 p-8 text-center dark:border-zinc-800 dark:bg-[#13131A]/60">
              <Folder className="mb-3 h-10 w-10 text-zinc-400" />
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Folder is empty</p>
              <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                Import documents, PDFs, TXT files, images, videos, audio, or APK packages to manage and preview them here.
              </p>
            </div>
          ) : viewMode === 'apk' && visibleFiles.length === 0 ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white/50 p-8 text-center dark:border-zinc-800 dark:bg-[#13131A]/60">
              <Package className="mb-3 h-10 w-10 text-zinc-400" />
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No APK files found</p>
              <p className="mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
                Import or download an .apk file to inspect its size and SHA-256 digest. On Android, installation always uses Android&apos;s official package installer.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:divide-zinc-800/80 dark:border-zinc-800/80 dark:bg-[#13131A]">
              {viewMode === 'browse' &&
                visibleFolders.map((folder) => (
                  <div key={folder.id} className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(folder.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400">
                        <Folder className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {folder.name}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">Folder · {formatDate(folder.updatedAt)}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenaming({ type: 'folder', id: folder.id, value: folder.name })}
                      aria-label={`Rename ${folder.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteFolderRecursive(folder.id)}
                      aria-label={`Delete ${folder.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

              {visibleFiles.map((file) => {
                const Icon = iconForFile(file);
                return (
                  <div key={file.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <button
                      type="button"
                      onClick={() => void openFilePreview(file)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {file.name}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {formatBytes(file.size)} · {formatDate(file.updatedAt)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRenaming({ type: 'file', id: file.id, value: file.name })}
                        title="Rename"
                        aria-label={`Rename ${file.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMoveCopyTarget({ mode: 'move', file })}
                        title="Move"
                        aria-label={`Move ${file.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800"
                      >
                        <FolderInput className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMoveCopyTarget({ mode: 'copy', file })}
                        title="Copy"
                        aria-label={`Copy ${file.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShare(file)}
                        title="Share"
                        aria-label={`Share ${file.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteFileItem(file.id)}
                        title="Delete"
                        aria-label={`Delete ${file.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Rename inline modal */}
      {renaming && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => void handleRenameSubmit(e)}
            className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-[#161620]"
          >
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Rename {renaming.type}
            </h3>
            <input
              type="text"
              autoFocus
              value={renaming.value}
              onChange={(e) => setRenaming({ ...renaming, value: e.target.value })}
              className="mt-3 h-10 w-full rounded-xl border border-zinc-300 bg-transparent px-3 text-sm focus:border-violet-500 focus:outline-none dark:border-zinc-700"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenaming(null)}
                className="rounded-xl px-3 py-1.5 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-medium text-white">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move / Copy picker */}
      {moveCopyTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-[#161620]">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 capitalize">
              {moveCopyTarget.mode} &ldquo;{moveCopyTarget.file.name}&rdquo; to
            </h3>
            <div className="mt-3 max-h-60 space-y-1 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  if (moveCopyTarget.mode === 'move') void moveFileItem(moveCopyTarget.file.id, null);
                  else void copyFileItem(moveCopyTarget.file.id, null);
                  setMoveCopyTarget(null);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Folder className="h-4 w-4 text-violet-500" />
                Storage (Root)
              </button>
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    if (moveCopyTarget.mode === 'move') void moveFileItem(moveCopyTarget.file.id, folder.id);
                    else void copyFileItem(moveCopyTarget.file.id, folder.id);
                    setMoveCopyTarget(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Folder className="h-4 w-4 text-violet-500" />
                  {folder.name}
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setMoveCopyTarget(null)}
                className="rounded-xl px-3 py-1.5 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* APK Details modal */}
      {apkDetails && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#13131A]">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400">
                <Package className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                  {apkDetails.name}
                </h3>
                <p className="text-xs text-zinc-500 tabular-nums">{formatBytes(apkDetails.size)}</p>
              </div>
            </div>

            {apkDetails.sha256 && (
              <div className="mb-4 rounded-xl bg-zinc-100 p-3 dark:bg-zinc-900">
                <p className="text-[11px] font-medium text-zinc-500">SHA-256 Digest</p>
                <p className="mt-1 break-all font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                  {apkDetails.sha256}
                </p>
              </div>
            )}

            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 text-xs text-amber-800 dark:text-amber-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Web browsers cannot install Android APK packages directly. Download this APK onto your Android device to open it with Android&apos;s official package installer (requires &ldquo;Install unknown apps&rdquo; permission in system settings).
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApkDetails(null)}
                className="rounded-xl px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadFile(apkDetails)}
                className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
              >
                <Download className="h-4 w-4" />
                <span>Save APK</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Preview Viewer */}
      {preview && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-black/95 text-white">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-sm font-semibold">{preview.file.name}</h3>
              <p className="text-xs text-white/60 tabular-nums">{formatBytes(preview.file.size)}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadFile(preview.file)}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs hover:bg-white/20"
              >
                <Download className="h-3.5 w-3.5" />
                Save
              </button>
              <button
                type="button"
                onClick={closePreview}
                aria-label="Close file preview"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto p-4">
            {preview.file.mimeType.startsWith('image/') && (
              <img src={preview.url} alt={preview.file.name} className="max-h-full max-w-full rounded-lg object-contain" />
            )}
            {preview.file.mimeType.startsWith('video/') && (
              <video src={preview.url} controls autoPlay className="max-h-full max-w-full rounded-lg" />
            )}
            {preview.file.mimeType.startsWith('audio/') && (
              <audio src={preview.url} controls autoPlay className="w-full max-w-md" />
            )}
            {isPdfFile(preview.file.name, preview.file.mimeType) && (
              <iframe src={preview.url} title={preview.file.name} className="h-full w-full rounded-lg bg-white" />
            )}
            {preview.textContent !== undefined && (
              <pre className="h-full w-full max-w-4xl overflow-auto rounded-xl bg-zinc-900 p-5 font-mono text-xs leading-relaxed text-zinc-100">
                {preview.textContent}
              </pre>
            )}
            {!preview.file.mimeType.startsWith('image/') &&
              !preview.file.mimeType.startsWith('video/') &&
              !preview.file.mimeType.startsWith('audio/') &&
              !isPdfFile(preview.file.name, preview.file.mimeType) &&
              preview.textContent === undefined && (
                <div className="text-center">
                  <FileText className="mx-auto mb-3 h-12 w-12 text-white/40" />
                  <p className="text-sm text-white/80">No inline viewer available for this file format.</p>
                  <button
                    type="button"
                    onClick={() => void handleDownloadFile(preview.file)}
                    className="mt-4 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white"
                  >
                    Download File
                  </button>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
};
