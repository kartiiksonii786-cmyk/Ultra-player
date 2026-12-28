import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Delete,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Music,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type { VaultCategory, VaultConfig, VaultItemSummary } from '../types';
import { useApp } from '../context/AppContext';
import {
  formatBytes,
  formatDate,
  getVaultCategory,
  isPdfFile,
  isTextFile,
  triggerBrowserDownload,
  uid,
} from '../utils/format';
import { db } from '../utils/storage';
import {
  createVaultConfig,
  decryptVaultData,
  decryptVaultMeta,
  encryptVaultPayload,
  verifyAndDeriveVaultKey,
} from '../utils/vaultCrypto';

type FilterCat = 'all' | VaultCategory;

export const VaultScreen: React.FC = () => {
  const { activeTab, settings, saveRestoredBlobToFiles, notify } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastActivityRef = useRef(Date.now());

  const [config, setConfig] = useState<VaultConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [items, setItems] = useState<VaultItemSummary[]>([]);
  const [category, setCategory] = useState<FilterCat>('all');
  const [encrypting, setEncrypting] = useState(false);

  // PIN entry state
  const [setupStep, setSetupStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  // Change PIN modal state
  const [showChangePin, setShowChangePin] = useState(false);
  const [newPinA, setNewPinA] = useState('');
  const [newPinB, setNewPinB] = useState('');

  // Viewer state
  const [preview, setPreview] = useState<{
    item: VaultItemSummary;
    url: string;
    textContent?: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const lockVault = useCallback(() => {
    setPreview((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setVaultKey(null);
    setItems([]);
    setPinInput('');
    setPinError('');
    setShowChangePin(false);
  }, []);

  // Load config on mount
  useEffect(() => {
    void (async () => {
      const cfg = await db.getVaultConfig();
      setConfig(cfg || null);
      setLoadingConfig(false);
    })();
  }, []);

  // Auto-lock when leaving Vault tab
  useEffect(() => {
    if (activeTab !== 'vault' && vaultKey && settings.autoLockOnLeaveVault) {
      lockVault();
    }
  }, [activeTab, vaultKey, settings.autoLockOnLeaveVault, lockVault]);

  // Auto-lock when page hidden
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && vaultKey) {
        lockVault();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [vaultKey, lockVault]);

  // Inactivity timer
  useEffect(() => {
    if (!vaultKey || settings.vaultInactivitySeconds <= 0) return;
    lastActivityRef.current = Date.now();
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', markActive);
    window.addEventListener('keydown', markActive);
    const interval = window.setInterval(() => {
      const elapsedSec = (Date.now() - lastActivityRef.current) / 1000;
      if (elapsedSec >= settings.vaultInactivitySeconds) {
        lockVault();
        notify('Vault locked due to inactivity', 'info');
      }
    }, 5000);
    return () => {
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.clearInterval(interval);
    };
  }, [vaultKey, settings.vaultInactivitySeconds, lockVault, notify]);

  const loadDecryptedIndex = useCallback(async (key: CryptoKey) => {
    const encryptedRows = await db.listVaultItems();
    const summaries: VaultItemSummary[] = [];
    for (const row of encryptedRows) {
      try {
        const meta = await decryptVaultMeta(key, row.encryptedMetaBase64, row.metaIvBase64);
        summaries.push({
          id: row.id,
          category: row.category,
          meta,
          encryptedSize: row.encryptedSize,
          addedAt: row.addedAt,
        });
      } catch {
        // skip corrupted or mismatched entries
      }
    }
    summaries.sort((a, b) => b.addedAt - a.addedAt);
    setItems(summaries);
  }, []);

  const handlePinSubmit = async (candidate: string) => {
    if (candidate.length < 4) {
      setPinError('Enter at least 4 digits');
      return;
    }
    setPinError('');
    setPinBusy(true);
    try {
      if (!config) {
        if (setupStep === 'create') {
          setFirstPin(candidate);
          setPinInput('');
          setSetupStep('confirm');
          return;
        }
        if (candidate !== firstPin) {
          setPinError('PINs do not match. Try again.');
          setPinInput('');
          setFirstPin('');
          setSetupStep('create');
          return;
        }
        const created = await createVaultConfig(candidate);
        await db.putVaultConfig(created.config);
        setConfig(created.config);
        setVaultKey(created.key);
        setPinInput('');
        setFirstPin('');
        setSetupStep('create');
        await loadDecryptedIndex(created.key);
        notify('Private Vault created and encrypted', 'success');
        return;
      }

      const key = await verifyAndDeriveVaultKey(candidate, config);
      if (!key) {
        setPinError('Incorrect PIN');
        setPinInput('');
        return;
      }
      setVaultKey(key);
      setPinInput('');
      lastActivityRef.current = Date.now();
      await loadDecryptedIndex(key);
    } finally {
      setPinBusy(false);
    }
  };

  const handleImport = async (fileList: FileList | File[]) => {
    if (!vaultKey) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setEncrypting(true);
    try {
      let count = 0;
      for (const file of files) {
        const buffer = await file.arrayBuffer();
        const cat = getVaultCategory(file.type || '', file.name);
        const now = Date.now();
        const meta = {
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          originalSize: file.size,
          addedAt: now,
          category: cat,
        };
        const encrypted = await encryptVaultPayload(vaultKey, meta, buffer);
        await db.putVaultItem({
          id: uid('vlt'),
          category: cat,
          encryptedMetaBase64: encrypted.encryptedMetaBase64,
          metaIvBase64: encrypted.metaIvBase64,
          dataIvBase64: encrypted.dataIvBase64,
          encryptedSize: encrypted.ciphertext.byteLength,
          ciphertext: encrypted.ciphertext,
          addedAt: now,
        });
        count += 1;
      }
      await loadDecryptedIndex(vaultKey);
      notify(`Encrypted and stored ${count} ${count === 1 ? 'file' : 'files'}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Encryption failed', 'error');
    } finally {
      setEncrypting(false);
    }
  };

  const handleViewItem = async (item: VaultItemSummary) => {
    if (!vaultKey) return;
    try {
      const row = await db.getVaultItem(item.id);
      if (!row) return;
      const decrypted = await decryptVaultData(vaultKey, row.ciphertext, row.dataIvBase64);
      const blob = new Blob([decrypted], { type: item.meta.mimeType });
      const url = URL.createObjectURL(blob);
      let textContent: string | undefined;
      if (isTextFile(item.meta.name, item.meta.mimeType)) {
        textContent = await blob.text();
      }
      setPreview({ item, url, textContent });
    } catch {
      notify('Unable to decrypt file', 'error');
    }
  };

  const closePreview = () => {
    setPreview((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const handleRestoreItem = async (item: VaultItemSummary) => {
    if (!vaultKey) return;
    const row = await db.getVaultItem(item.id);
    if (!row) return;
    const decrypted = await decryptVaultData(vaultKey, row.ciphertext, row.dataIvBase64);
    const blob = new Blob([decrypted], { type: item.meta.mimeType });
    await saveRestoredBlobToFiles(blob, item.meta.name, item.meta.mimeType);
    triggerBrowserDownload(blob, item.meta.name);
    notify(`Restored "${item.meta.name}" to File Manager and downloaded`, 'success');
  };

  const handleDeleteItem = async (id: string) => {
    await db.deleteVaultItem(id);
    setItems((prev) => prev.filter((i) => i.id !== id));
    setConfirmDeleteId(null);
    notify('Encrypted file deleted', 'info');
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultKey || !config) return;
    if (!/^\d{4,8}$/.test(newPinA)) {
      notify('PIN must be 4 to 8 digits', 'error');
      return;
    }
    if (newPinA !== newPinB) {
      notify('New PINs do not match', 'error');
      return;
    }
    setPinBusy(true);
    try {
      const next = await createVaultConfig(newPinA);
      const encryptedRows = await db.listVaultItems();
      for (const row of encryptedRows) {
        const meta = await decryptVaultMeta(vaultKey, row.encryptedMetaBase64, row.metaIvBase64);
        const data = await decryptVaultData(vaultKey, row.ciphertext, row.dataIvBase64);
        const reEncrypted = await encryptVaultPayload(next.key, meta, data);
        await db.putVaultItem({
          ...row,
          encryptedMetaBase64: reEncrypted.encryptedMetaBase64,
          metaIvBase64: reEncrypted.metaIvBase64,
          dataIvBase64: reEncrypted.dataIvBase64,
          encryptedSize: reEncrypted.ciphertext.byteLength,
          ciphertext: reEncrypted.ciphertext,
        });
      }
      await db.putVaultConfig(next.config);
      setConfig(next.config);
      setVaultKey(next.key);
      setNewPinA('');
      setNewPinB('');
      setShowChangePin(false);
      notify('PIN changed and all vault files re-encrypted', 'success');
    } catch {
      notify('Failed to change PIN', 'error');
    } finally {
      setPinBusy(false);
    }
  };

  const handleResetVault = async () => {
    lockVault();
    await db.clearVault();
    setConfig(null);
    setConfirmReset(false);
    notify('Vault reset and all encrypted data erased', 'info');
  };

  const filteredItems = useMemo(
    () => (category === 'all' ? items : items.filter((i) => i.category === category)),
    [items, category]
  );

  if (loadingConfig) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-zinc-500">
        Loading vault...
      </div>
    );
  }

  // Locked / Setup screen
  if (!vaultKey) {
    const pushDigit = (d: string) => {
      if (pinInput.length >= 8) return;
      setPinError('');
      setPinInput((p) => p + d);
    };

    return (
      <section className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-5 py-10">
        <div className="w-full rounded-3xl border border-zinc-200/80 bg-white p-7 text-center shadow-sm dark:border-zinc-800/80 dark:bg-[#13131A]">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400">
            <Lock className="h-7 w-7" />
          </div>

          <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
            {!config
              ? setupStep === 'create'
                ? 'Set Up Private Vault'
                : 'Confirm Your PIN'
              : 'Private Vault Locked'}
          </h1>
          <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            {!config
              ? 'Files and metadata are encrypted with AES-256-GCM. Your PIN is never stored in plain text.'
              : 'Enter your PIN to decrypt and access private files.'}
          </p>

          {/* PIN dots */}
          <div className="my-6 flex items-center justify-center gap-2.5">
            {Array.from({ length: Math.max(4, pinInput.length) }).map((_, idx) => (
              <span
                key={idx}
                className={`h-3.5 w-3.5 rounded-full transition-colors ${
                  idx < pinInput.length
                    ? 'bg-violet-600 dark:bg-violet-500'
                    : 'bg-zinc-200 dark:bg-zinc-700'
                }`}
              />
            ))}
          </div>

          {pinError && <p className="mb-4 text-xs font-medium text-red-500">{pinError}</p>}

          {/* Numeric Keypad */}
          <div className="mx-auto grid max-w-[260px] grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={pinBusy}
                onClick={() => pushDigit(digit)}
                className="flex h-14 items-center justify-center rounded-2xl bg-zinc-100 font-display text-lg font-semibold text-zinc-900 transition-colors hover:bg-zinc-200 active:scale-95 dark:bg-zinc-800/80 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              disabled={pinBusy || pinInput.length === 0}
              onClick={() => setPinInput((p) => p.slice(0, -1))}
              aria-label="Backspace"
              className="flex h-14 items-center justify-center rounded-2xl text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <Delete className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={pinBusy}
              onClick={() => pushDigit('0')}
              className="flex h-14 items-center justify-center rounded-2xl bg-zinc-100 font-display text-lg font-semibold text-zinc-900 transition-colors hover:bg-zinc-200 active:scale-95 dark:bg-zinc-800/80 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              0
            </button>
            <button
              type="button"
              disabled={pinBusy || pinInput.length < 4}
              onClick={() => void handlePinSubmit(pinInput)}
              aria-label="Submit PIN"
              className="flex h-14 items-center justify-center rounded-2xl bg-violet-600 text-white transition-colors hover:bg-violet-700 disabled:opacity-40"
            >
              <Unlock className="h-5 w-5" />
            </button>
          </div>

          {config && (
            <div className="mt-6 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              {confirmReset ? (
                <div className="space-y-2">
                  <p className="text-xs text-red-500">
                    Resetting permanently erases all encrypted files. Continue?
                  </p>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleResetVault()}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                    >
                      Erase & Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg px-3 py-1.5 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                >
                  Forgot PIN? Reset vault
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto min-h-full max-w-7xl px-4 py-5 sm:px-6 lg:py-7">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleImport(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            <ShieldCheck className="h-6 w-6 text-violet-600 dark:text-violet-400" />
            Private Vault
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
            {items.length} encrypted {items.length === 1 ? 'file' : 'files'} · AES-256-GCM protected
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowChangePin(true)}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#13131A] dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <KeyRound className="h-4 w-4" />
            <span>Change PIN</span>
          </button>
          <button
            type="button"
            onClick={lockVault}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#13131A] dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Lock className="h-4 w-4" />
            <span>Lock</span>
          </button>
          <button
            type="button"
            disabled={encrypting}
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[42px] items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            <span>{encrypting ? 'Encrypting...' : 'Import Files'}</span>
          </button>
        </div>
      </div>

      {/* Category Filter */}
      <div className="mb-5 flex flex-wrap items-center gap-1 rounded-xl bg-zinc-200/70 p-1 sm:w-fit dark:bg-zinc-800/80">
        {(['all', 'photo', 'video', 'audio', 'document'] as FilterCat[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-[34px] rounded-lg px-3 text-xs font-medium capitalize transition-colors ${
              category === cat
                ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            {cat === 'all' ? `All (${items.length})` : cat}
          </button>
        ))}
      </div>

      {/* Vault Contents */}
      {filteredItems.length === 0 ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-white/60 px-6 py-12 text-center dark:border-zinc-800 dark:bg-[#13131A]/70">
          <Lock className="mb-3 h-10 w-10 text-violet-500/70" />
          <p className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            No encrypted files in this view
          </p>
          <p className="mt-1.5 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
            Import photos, videos, audio, or documents. Every file and its filename are encrypted before storage.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:divide-zinc-800/80 dark:border-zinc-800/80 dark:bg-[#13131A]">
          {filteredItems.map((item) => {
            const Icon =
              item.category === 'photo'
                ? ImageIcon
                : item.category === 'video'
                ? Film
                : item.category === 'audio'
                ? Music
                : FileText;
            return (
              <div key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.meta.name}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {formatBytes(item.meta.originalSize)} · {formatDate(item.addedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleViewItem(item)}
                    title="Decrypt and view"
                    aria-label={`View ${item.meta.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRestoreItem(item)}
                    title="Restore and download"
                    aria-label={`Restore ${item.meta.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    <ArrowDownToLine className="h-4 w-4" />
                  </button>
                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDeleteItem(item.id)}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Delete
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
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Delete ${item.meta.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Change PIN Modal */}
      {showChangePin && (
        <div
          data-no-swipe="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={(e) => void handleChangePin(e)}
            className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#13131A]"
          >
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
              Change Vault PIN
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              All encrypted items will be re-encrypted under your new PIN.
            </p>
            <div className="mt-4 space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={newPinA}
                onChange={(e) => setNewPinA(e.target.value.replace(/\D/g, ''))}
                placeholder="New PIN (4–8 digits)"
                className="h-11 w-full rounded-xl border border-zinc-300 bg-transparent px-3.5 text-sm focus:border-violet-500 focus:outline-none dark:border-zinc-700"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={newPinB}
                onChange={(e) => setNewPinB(e.target.value.replace(/\D/g, ''))}
                placeholder="Confirm new PIN"
                className="h-11 w-full rounded-xl border border-zinc-300 bg-transparent px-3.5 text-sm focus:border-violet-500 focus:outline-none dark:border-zinc-700"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowChangePin(false)}
                className="rounded-xl px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pinBusy}
                className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60"
              >
                {pinBusy ? 'Re-encrypting...' : 'Update PIN'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Decrypted Preview Modal */}
      {preview && (
        <div
          data-no-swipe="true"
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-sm font-semibold">{preview.item.meta.name}</h3>
              <p className="text-xs text-white/60 tabular-nums">
                Decrypted in memory · {formatBytes(preview.item.meta.originalSize)}
              </p>
            </div>
            <button
              type="button"
              onClick={closePreview}
              aria-label="Close preview"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto p-4">
            {preview.item.category === 'photo' && (
              <img
                src={preview.url}
                alt={preview.item.meta.name}
                className="max-h-full max-w-full rounded-lg object-contain"
              />
            )}
            {preview.item.category === 'video' && (
              <video src={preview.url} controls autoPlay className="max-h-full max-w-full rounded-lg" />
            )}
            {preview.item.category === 'audio' && (
              <audio src={preview.url} controls autoPlay className="w-full max-w-md" />
            )}
            {preview.item.category === 'document' && isPdfFile(preview.item.meta.name, preview.item.meta.mimeType) && (
              <iframe src={preview.url} title={preview.item.meta.name} className="h-full w-full rounded-lg bg-white" />
            )}
            {preview.item.category === 'document' && preview.textContent !== undefined && (
              <pre className="h-full w-full max-w-4xl overflow-auto rounded-xl bg-zinc-900 p-5 font-mono text-xs leading-relaxed text-zinc-100">
                {preview.textContent}
              </pre>
            )}
            {preview.item.category === 'document' &&
              !isPdfFile(preview.item.meta.name, preview.item.meta.mimeType) &&
              preview.textContent === undefined && (
                <div className="text-center">
                  <FileText className="mx-auto mb-3 h-12 w-12 text-white/40" />
                  <p className="text-sm text-white/80">Preview unavailable for this document type.</p>
                  <button
                    type="button"
                    onClick={() => void handleRestoreItem(preview.item)}
                    className="mt-4 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-700"
                  >
                    Restore & Download
                  </button>
                </div>
              )}
          </div>
        </div>
      )}
    </section>
  );
};
