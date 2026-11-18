const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_HASH = 'SHA-256';
const KEY_LENGTH_BITS = 256;

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto is not available in this browser.');
  }
  return subtle;
}

export function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

async function importPasswordKey(password: string): Promise<CryptoKey> {
  return getSubtle().importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );
}

export async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const baseKey = await importPasswordKey(password);
  return getSubtle().deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: PBKDF2_HASH,
    },
    baseKey,
    { name: 'AES-GCM', length: KEY_LENGTH_BITS },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function createPasswordVerifier(password: string): Promise<{
  salt: string;
  hash: string;
  iterations: number;
}> {
  const salt = randomBytes(16);
  const baseKey = await importPasswordKey(password);
  const bits = await getSubtle().deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: PBKDF2_HASH,
    },
    baseKey,
    KEY_LENGTH_BITS
  );
  return {
    salt: bufferToBase64(salt),
    hash: bufferToBase64(bits),
    iterations: PBKDF2_ITERATIONS,
  };
}

export async function verifyPassword(
  password: string,
  verifier: { salt: string; hash: string; iterations: number }
): Promise<boolean> {
  try {
    const salt = base64ToBytes(verifier.salt);
    const baseKey = await importPasswordKey(password);
    const bits = await getSubtle().deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: verifier.iterations || PBKDF2_ITERATIONS,
      hash: PBKDF2_HASH,
    },
      baseKey,
      KEY_LENGTH_BITS
    );
    const computed = bufferToBase64(bits);
    if (computed.length !== verifier.hash.length) return false;
    let mismatch = 0;
    for (let i = 0; i < computed.length; i += 1) {
      mismatch |= computed.charCodeAt(i) ^ verifier.hash.charCodeAt(i);
    }
    return mismatch === 0;
  } catch {
    return false;
  }
}

export async function encryptJson(password: string, payload: unknown): Promise<{
  salt: string;
  iv: string;
  ciphertext: string;
}> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveAesKey(password, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const ciphertext = await getSubtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, encoded);
  return {
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(ciphertext),
  };
}

export async function decryptJson<T>(
  password: string,
  bundle: { salt: string; iv: string; ciphertext: string }
): Promise<T> {
  const salt = base64ToBytes(bundle.salt);
  const iv = base64ToBytes(bundle.iv);
  const ciphertext = base64ToBytes(bundle.ciphertext);
  const key = await deriveAesKey(password, salt);
  const plain = await getSubtle().decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
