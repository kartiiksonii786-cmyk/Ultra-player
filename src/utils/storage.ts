import type {
  AudioMeta,
  AudioRecord,
  BookmarkRecord,
  DownloadRecord,
  FileFolderRecord,
  HistoryRecord,
  PlaylistRecord,
  VaultConfig,
  VaultEncryptedItem,
  VideoMeta,
  VideoRecord,
  VirtualFileMeta,
  VirtualFileRecord,
} from '../types';

const DB_NAME = 'ultra_player_db';
const DB_VERSION = 1;

export const STORES = {
  VIDEOS: 'videos',
  AUDIO: 'audio',
  PLAYLISTS: 'playlists',
  BOOKMARKS: 'bookmarks',
  HISTORY: 'history',
  FOLDERS: 'folders',
  FILES: 'files',
  DOWNLOADS: 'downloads',
  VAULT_CONFIG: 'vault_config',
  VAULT_ITEMS: 'vault_items',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Failed to open local database'));
    };
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.VIDEOS)) {
        db.createObjectStore(STORES.VIDEOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.AUDIO)) {
        db.createObjectStore(STORES.AUDIO, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.PLAYLISTS)) {
        db.createObjectStore(STORES.PLAYLISTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.BOOKMARKS)) {
        db.createObjectStore(STORES.BOOKMARKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.HISTORY)) {
        db.createObjectStore(STORES.HISTORY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.FOLDERS)) {
        db.createObjectStore(STORES.FOLDERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.FILES)) {
        db.createObjectStore(STORES.FILES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.DOWNLOADS)) {
        db.createObjectStore(STORES.DOWNLOADS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.VAULT_CONFIG)) {
        db.createObjectStore(STORES.VAULT_CONFIG, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.VAULT_ITEMS)) {
        db.createObjectStore(STORES.VAULT_ITEMS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
  return dbPromise;
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function getById<T>(storeName: string, id: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function putRecord<T>(storeName: string, record: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteRecord(storeName: string, id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const db = {
  // Videos
  async listVideosMeta(): Promise<VideoMeta[]> {
    const all = await getAll<VideoRecord>(STORES.VIDEOS);
    return all.map(({ blob: _blob, ...meta }) => meta);
  },
  getVideo: (id: string) => getById<VideoRecord>(STORES.VIDEOS, id),
  putVideo: (record: VideoRecord) => putRecord(STORES.VIDEOS, record),
  async updateVideoPosition(id: string, position: number): Promise<void> {
    const existing = await getById<VideoRecord>(STORES.VIDEOS, id);
    if (!existing) return;
    existing.position = position;
    existing.lastPlayedAt = Date.now();
    await putRecord(STORES.VIDEOS, existing);
  },
  deleteVideo: (id: string) => deleteRecord(STORES.VIDEOS, id),

  // Audio
  async listAudioMeta(): Promise<AudioMeta[]> {
    const all = await getAll<AudioRecord>(STORES.AUDIO);
    return all.map(({ blob: _blob, ...meta }) => meta);
  },
  getAudio: (id: string) => getById<AudioRecord>(STORES.AUDIO, id),
  putAudio: (record: AudioRecord) => putRecord(STORES.AUDIO, record),
  deleteAudio: (id: string) => deleteRecord(STORES.AUDIO, id),

  // Playlists
  listPlaylists: () => getAll<PlaylistRecord>(STORES.PLAYLISTS),
  putPlaylist: (record: PlaylistRecord) => putRecord(STORES.PLAYLISTS, record),
  deletePlaylist: (id: string) => deleteRecord(STORES.PLAYLISTS, id),

  // Browser
  listBookmarks: () => getAll<BookmarkRecord>(STORES.BOOKMARKS),
  putBookmark: (record: BookmarkRecord) => putRecord(STORES.BOOKMARKS, record),
  deleteBookmark: (id: string) => deleteRecord(STORES.BOOKMARKS, id),

  listHistory: () => getAll<HistoryRecord>(STORES.HISTORY),
  putHistory: (record: HistoryRecord) => putRecord(STORES.HISTORY, record),
  deleteHistory: (id: string) => deleteRecord(STORES.HISTORY, id),
  clearHistory: () => clearStore(STORES.HISTORY),

  // Folders & Files
  listFolders: () => getAll<FileFolderRecord>(STORES.FOLDERS),
  putFolder: (record: FileFolderRecord) => putRecord(STORES.FOLDERS, record),
  deleteFolder: (id: string) => deleteRecord(STORES.FOLDERS, id),

  async listFilesMeta(): Promise<VirtualFileMeta[]> {
    const all = await getAll<VirtualFileRecord>(STORES.FILES);
    return all.map(({ blob: _blob, ...meta }) => meta);
  },
  getFile: (id: string) => getById<VirtualFileRecord>(STORES.FILES, id),
  putFile: (record: VirtualFileRecord) => putRecord(STORES.FILES, record),
  deleteFile: (id: string) => deleteRecord(STORES.FILES, id),

  // Downloads
  async listDownloads(): Promise<DownloadRecord[]> {
    const all = await getAll<DownloadRecord>(STORES.DOWNLOADS);
    return all.sort((a, b) => b.createdAt - a.createdAt);
  },
  putDownload: (record: DownloadRecord) => putRecord(STORES.DOWNLOADS, record),
  deleteDownload: (id: string) => deleteRecord(STORES.DOWNLOADS, id),

  // Vault (isolated object stores)
  getVaultConfig: () => getById<VaultConfig>(STORES.VAULT_CONFIG, 'config'),
  putVaultConfig: (config: VaultConfig) => putRecord(STORES.VAULT_CONFIG, config),
  clearVault: async () => {
    await clearStore(STORES.VAULT_ITEMS);
    await clearStore(STORES.VAULT_CONFIG);
  },
  listVaultItems: () => getAll<VaultEncryptedItem>(STORES.VAULT_ITEMS),
  getVaultItem: (id: string) => getById<VaultEncryptedItem>(STORES.VAULT_ITEMS, id),
  putVaultItem: (item: VaultEncryptedItem) => putRecord(STORES.VAULT_ITEMS, item),
  deleteVaultItem: (id: string) => deleteRecord(STORES.VAULT_ITEMS, id),

  async getStorageBreakdown(): Promise<{
    videos: number;
    audio: number;
    files: number;
    vault: number;
    quota?: number;
    usage?: number;
  }> {
    const [videos, audio, files, vaultItems] = await Promise.all([
      getAll<VideoRecord>(STORES.VIDEOS),
      getAll<AudioRecord>(STORES.AUDIO),
      getAll<VirtualFileRecord>(STORES.FILES),
      getAll<VaultEncryptedItem>(STORES.VAULT_ITEMS),
    ]);

    const sum = <T,>(arr: T[], fn: (x: T) => number) => arr.reduce((acc, x) => acc + (fn(x) || 0), 0);
    let quota: number | undefined;
    let usage: number | undefined;
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      try {
        const est = await navigator.storage.estimate();
        quota = est.quota;
        usage = est.usage;
      } catch {
        // ignore estimate errors
      }
    }

    return {
      videos: sum(videos, (v) => v.size),
      audio: sum(audio, (a) => a.size),
      files: sum(files, (f) => f.size),
      vault: sum(vaultItems, (i) => i.encryptedSize),
      quota,
      usage,
    };
  },

  async clearNonVaultCaches(): Promise<void> {
    await clearStore(STORES.HISTORY);
    const videos = await getAll<VideoRecord>(STORES.VIDEOS);
    for (const v of videos) {
      if (v.thumbnailDataUrl) {
        await putRecord(STORES.VIDEOS, { ...v, thumbnailDataUrl: undefined });
      }
    }
  },
};
