const encoder = new TextEncoder();
const randomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));
const encodeBytes = (bytes) => btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join(""));
const decodeBytes = (encoded) => Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));

async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", iterations: 600_000, hash: "SHA-256", salt },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptEntries(items, key, salt) {
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(JSON.stringify(items)),
  );
  return JSON.stringify({
    salt: encodeBytes(salt),
    iv: encodeBytes(iv),
    data: encodeBytes(new Uint8Array(data)),
  });
}

async function decryptEntries(record, key) {
  const cleartext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decodeBytes(record.iv) },
    key,
    decodeBytes(record.data),
  );
  return JSON.parse(new TextDecoder().decode(cleartext));
}

export async function unlockVault(raw, password) {
  const record = raw ? JSON.parse(raw) : null;
  const salt = record ? decodeBytes(record.salt) : randomBytes(16);
  const key = await deriveKey(password, salt);
  const items = record ? await decryptEntries(record, key) : [];
  return { salt, key, items };
}
