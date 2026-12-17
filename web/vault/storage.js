import { encryptEntries, unlockVault } from "./encryption.js";

// Keep the original format and storage key so v1 collections remain readable.
const STORAGE_KEY = "http404.v1";

export function readCollection() {
  if (!crypto.subtle) throw Error("Web Crypto is unavailable.");
  return localStorage.getItem(STORAGE_KEY);
}

export async function openCollection(original, password) {
  const vault = await unlockVault(original, password).catch(() => {
    throw Error("Incorrect passphrase or damaged saved data.");
  });
  return { ...vault, original };
}

export async function writeCollection(session, items, signal) {
  const encrypted = items.length ? await encryptEntries(items, session.key, session.salt) : null;
  signal.throwIfAborted();
  if (readCollection() !== session.original)
    throw Error("Saved requests changed in another tab. Close and reopen.");
  if (encrypted) localStorage.setItem(STORAGE_KEY, encrypted);
  else localStorage.removeItem(STORAGE_KEY);
  session.original = encrypted;
  session.items = items;
}
