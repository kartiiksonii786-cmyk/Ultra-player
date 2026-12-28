import type { VaultConfig, VaultDecryptedMeta } from '../types';

const PBKDF2_ITERATIONS = 150000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importPinKeyMaterial(pin: string): Promise<CryptoKey> {
  const encoded = new TextEncoder().encode(pin);
  return crypto.subtle.importKey('raw', encoded, { name: 'PBKDF2' }, false, [
    'deriveKey',
    'deriveBits',
  ]);
}

export async function createVaultConfig(pin: string): Promise<{ config: VaultConfig; key: CryptoKey }> {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const keyMaterial = await importPinKeyMaterial(pin);

  // Derive 512 bits: first 256 bits for AES-256-GCM key, last 256 bits for stored verification hash
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    512
  );

  const derivedBytes = new Uint8Array(derivedBits);
  const aesKeyBytes = derivedBytes.slice(0, 32);
  const verifierBytes = derivedBytes.slice(32, 64);

  const key = await crypto.subtle.importKey(
    'raw',
    aesKeyBytes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  const now = Date.now();
  return {
    config: {
      id: 'config',
      saltBase64: bytesToBase64(salt),
      pinHashBase64: bytesToBase64(verifierBytes),
      iterations: PBKDF2_ITERATIONS,
      createdAt: now,
      updatedAt: now,
    },
    key,
  };
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function verifyAndDeriveVaultKey(
  pin: string,
  config: VaultConfig
): Promise<CryptoKey | null> {
  const salt = base64ToBytes(config.saltBase64);
  const expectedVerifier = base64ToBytes(config.pinHashBase64);
  const keyMaterial = await importPinKeyMaterial(pin);

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: config.iterations || PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    512
  );

  const derivedBytes = new Uint8Array(derivedBits);
  const aesKeyBytes = derivedBytes.slice(0, 32);
  const verifierBytes = derivedBytes.slice(32, 64);

  if (!timingSafeEqual(verifierBytes, expectedVerifier)) {
    return null;
  }

  return crypto.subtle.importKey(
    'raw',
    aesKeyBytes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultPayload(
  key: CryptoKey,
  meta: VaultDecryptedMeta,
  data: ArrayBuffer
): Promise<{
  encryptedMetaBase64: string;
  metaIvBase64: string;
  dataIvBase64: string;
  ciphertext: ArrayBuffer;
}> {
  const metaIv = crypto.getRandomValues(new Uint8Array(12));
  const dataIv = crypto.getRandomValues(new Uint8Array(12));
  const metaBytes = new TextEncoder().encode(JSON.stringify(meta));

  const encryptedMeta = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: metaIv },
    key,
    metaBytes
  );

  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: dataIv },
    key,
    data
  );

  return {
    encryptedMetaBase64: bytesToBase64(new Uint8Array(encryptedMeta)),
    metaIvBase64: bytesToBase64(metaIv),
    dataIvBase64: bytesToBase64(dataIv),
    ciphertext,
  };
}

export async function decryptVaultMeta(
  key: CryptoKey,
  encryptedMetaBase64: string,
  metaIvBase64: string
): Promise<VaultDecryptedMeta> {
  const metaIv = base64ToBytes(metaIvBase64);
  const encryptedMeta = base64ToBytes(encryptedMetaBase64);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: metaIv },
    key,
    encryptedMeta
  );
  return JSON.parse(new TextDecoder().decode(decrypted)) as VaultDecryptedMeta;
}

export async function decryptVaultData(
  key: CryptoKey,
  ciphertext: ArrayBuffer,
  dataIvBase64: string
): Promise<ArrayBuffer> {
  const dataIv = base64ToBytes(dataIvBase64);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: dataIv }, key, ciphertext);
}
