import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { webcrypto } from "node:crypto";
const { template, unlock, seal } = vm.runInNewContext(
  (await readFile(new URL("./web/vault.js", import.meta.url), "utf8")) +
    "\n;({template,unlock,seal})",
  { crypto: webcrypto, TextEncoder, TextDecoder, URL, btoa, atob },
);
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
  const entry = template(draft, "my request");
  assert(!JSON.stringify(entry).includes("secret"));
  const pass = "unique test passphrase";
  const { key, salt } = await unlock(null, pass);
  const raw = await seal([entry], key, salt);
  assert(!/private|example|my request/.test(raw));
  assert.notEqual(raw, await seal([entry], key, salt));
  assert.equal(
    JSON.stringify((await unlock(raw, pass)).items),
    JSON.stringify([entry]),
  );
  await assert.rejects(unlock(raw, "incorrect passphrase"));
  const changed = JSON.parse(raw);
  changed.data = (changed.data[0] === "A" ? "B" : "A") + changed.data.slice(1);
  await assert.rejects(unlock(JSON.stringify(changed), pass));
});
test("Reject embedded credentials and sensitive parameter names", () => {
  for (const url of [
    "https://user:pass@example.org",
    "https://example.org/?api_key=123",
    "https://example.org/#token",
  ])
    assert.throws(() => template({ ...draft, url }, "test"));
  assert.throws(() =>
    template({ ...draft, rows: { params: [{ key: "access_token" }] } }, "test"),
  );
});
