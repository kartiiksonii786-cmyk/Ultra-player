export type MainTab = 'videos' | 'music' | 'browser' | 'vault';

export type ThemeMode = 'dark' | 'light' | 'system';

export type SortOption = 'name' | 'date' | 'size';

export type RepeatMode = 'off' | 'all' | 'one';

export type SearchEngine = 'google' | 'duckduckgo' | 'bing';

export interface VideoRecord {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  duration: number;
  width: number;
  height: number;
  addedAt: number;
  lastPlayedAt?: number;
  position: number;
  thumbnailDataUrl?: string;
  blob: Blob;
}

export type VideoMeta = Omit<VideoRecord, 'blob'>;

export interface AudioRecord {
  id: string;
  name: string;
  title: string;
  artist: string;
  album: string;
  size: number;
  mimeType: string;
  duration: number;
  addedAt: number;
  coverDataUrl?: string;
  blob: Blob;
}

export type AudioMeta = Omit<AudioRecord, 'blob'>;

export interface PlaylistRecord {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  history: string[];
  historyIndex: number;
  isLoading?: boolean;
}

export interface BookmarkRecord {
  id: string;
  title: string;
  url: string;
  createdAt: number;
}

export interface HistoryRecord {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

export interface VaultConfig {
  id: 'config';
  saltBase64: string;
  pinHashBase64: string;
  iterations: number;
  createdAt: number;
  updatedAt: number;
}

export type VaultCategory = 'photo' | 'video' | 'audio' | 'document';

export interface VaultEncryptedItem {
  id: string;
  category: VaultCategory;
  encryptedMetaBase64: string;
  metaIvBase64: string;
  dataIvBase64: string;
  encryptedSize: number;
  ciphertext: ArrayBuffer;
  addedAt: number;
}

export interface VaultDecryptedMeta {
  name: string;
  mimeType: string;
  originalSize: number;
  duration?: number;
  addedAt: number;
  category: VaultCategory;
}

export interface VaultItemSummary {
  id: string;
  category: VaultCategory;
  meta: VaultDecryptedMeta;
  encryptedSize: number;
  addedAt: number;
}

export interface FileFolderRecord {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface VirtualFileRecord {
  id: string;
  name: string;
  folderId: string | null;
  mimeType: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  sha256?: string;
  source?: 'import' | 'download' | 'restored';
  blob: Blob;
}

export type VirtualFileMeta = Omit<VirtualFileRecord, 'blob'>;

export type DownloadStatus = 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface DownloadRecord {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  totalBytes: number;
  receivedBytes: number;
  supportsRange: boolean;
  status: DownloadStatus;
  error?: string;
  createdAt: number;
  completedAt?: number;
  fileId?: string;
  chunks?: Uint8Array[];
}

export interface AppSettings {
  theme: ThemeMode;
  defaultPlaybackRate: number;
  autoplayNextVideo: boolean;
  resumePlaybackPosition: boolean;
  defaultSort: SortOption;
  searchEngine: SearchEngine;
  autoLockOnLeaveVault: boolean;
  vaultInactivitySeconds: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  defaultPlaybackRate: 1,
  autoplayNextVideo: true,
  resumePlaybackPosition: true,
  defaultSort: 'date',
  searchEngine: 'google',
  autoLockOnLeaveVault: true,
  vaultInactivitySeconds: 120,
};
