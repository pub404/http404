import test from "node:test";
import assert from "node:assert/strict";
import { createTemplate } from "../web/vault/template.js";
import { unlockVault, encryptEntries } from "../web/vault/encryption.js";
import { webcrypto } from "node:crypto";
globalThis.crypto ??= webcrypto;
const draft = {
  method: "POST",
  url: "https://example.org/items",
  rows: {
    params: [{ enabled: true, key: "search", value: "private value" }],
    headers: [{ key: "Authorization", value: "secret" }],
  },
  auth: { password: "secret" },
  body: "secret",
};
test("Only endpoint and query fields survive encryption", async () => {
  const entry = createTemplate(draft, "my request");
  assert(!JSON.stringify(entry).includes("secret"));
  const password = "unique test passphrase";
  const { key, salt } = await unlockVault(null, password);
  const raw = await encryptEntries([entry], key, salt);
  assert(!/private|example|my request/.test(raw));
  assert.notEqual(raw, await encryptEntries([entry], key, salt));
  assert.deepEqual((await unlockVault(raw, password)).items, [entry]);
  await assert.rejects(unlockVault(raw, "incorrect passphrase"));
  const changed = JSON.parse(raw);
  changed.data = (changed.data[0] === "A" ? "B" : "A") + changed.data.slice(1);
  await assert.rejects(unlockVault(JSON.stringify(changed), password));
});
test("Reject embedded credentials and sensitive parameter names", () => {
  for (const url of [
    "https://user:pass@example.org",
    "https://example.org/?api_key=123",
    "https://example.org/#token",
  ])
    assert.throws(() => createTemplate({ ...draft, url }, "test"));
  assert.throws(() =>
    createTemplate({ ...draft, rows: { params: [{ key: "access_token" }] } }, "test"),
  );
});
