const storageName = "http404.v1";
const encoder = new TextEncoder();
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
const encodeBytes = (bytes) =>
  btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join(""));
const decodeBytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", iterations: 600000, hash: "SHA-256", salt },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function seal(items, key, salt) {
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
async function unlock(raw, password) {
  const record = raw ? JSON.parse(raw) : null;
  const salt = record ? decodeBytes(record.salt) : randomBytes(16);
  const key = await deriveKey(password, salt);
  const items = record
    ? JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: decodeBytes(record.iv) },
            key,
            decodeBytes(record.data),
          ),
        ),
      )
    : [];
  return { salt, key, items };
}
function template(draft, name) {
  const url = new URL(draft.url.trim());
  const keys = [
    ...url.searchParams.keys(),
    ...draft.rows.params.map((r) => r.key),
  ];
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.hash ||
    keys.some((k) =>
      /token|secret|password|passwd|authorization|signature|cookie|credential|api.?key|session|^key$|^sig$/i.test(
        k.trim(),
      ),
    )
  )
    throw Error(
      "Remove credentials, sensitive parameters and URL fragments before saving.",
    );
  return {
    name,
    method: draft.method,
    url: draft.url.trim(),
    params: draft.rows.params.map(({ enabled, key, value }) => ({
      enabled,
      key,
      value,
    })),
  };
}
function setupVault() {
  const modal = $("vault"),
    form = $("unlock"),
    items = $("items"),
    problem = $("problem");
  let saving = false,
    original,
    session,
    timer;
  function clear() {
    clearTimeout(timer);
    session = null;
    original = null;
    form.reset();
    items.replaceChildren();
    problem.textContent = "";
  }
  function show(save) {
    clear();
    saving = save;
    try {
      if (!crypto.subtle) throw Error();
      original = localStorage.getItem(storageName);
    } catch {
      toast("Encrypted storage unavailable in this browser.");
      return;
    }
    $("vault-title").textContent = save ? "Save request" : "Saved requests";
    $("label").hidden = !save;
    $("entry").required = save;
    $("entry").value = save ? tabName(current()) : "";
    $("repeat").hidden = !!original;
    $("confirm-pass").required = !original;
    $("proceed").textContent = save ? "Encrypt and save" : "Unlock";
    $("proceed").disabled = false;
    form.hidden = !save && !original;
    $("explain").textContent = form.hidden
      ? "No requests saved in this browser."
      : save
        ? "Only the name, method, URL and query parameters are encrypted in this browser. Keep secrets out of these fields. Headers, authorization, body and responses are excluded."
        : "Unlock on this device. Opening a request fills a new tab without sending it.";
    if (!original && save)
      $("explain").textContent +=
        " Choose a unique passphrase. There is no recovery if lost.";
    modal.showModal();
  }
  async function write(list) {
    const active = session;
    const next = list.length ? await seal(list, active.key, active.salt) : null;
    if (!modal.open || session !== active) throw Error("Unlock again.");
    if (localStorage.getItem(storageName) !== original)
      throw Error("Saved requests changed in another tab. Close and reopen.");
    if (next) localStorage.setItem(storageName, next);
    else localStorage.removeItem(storageName);
    original = next;
    active.items = list;
  }
  function listItems() {
    items.replaceChildren();
    for (const entry of session.items) {
      const row = create("div", "saved-row");
      const open = create(
        "button",
        "outline",
        entry.method + " · " + entry.name,
      );
      open.onclick = () => {
        const draft = emptyDraft();
        draft.method = entry.method;
        draft.url = entry.url;
        draft.rows.params = structuredClone(entry.params);
        addTab(draft, entry.name);
        modal.close();
      };
      const remove = create("button", "quiet", "Delete");
      remove.onclick = async () => {
        if (!confirm("Delete this saved request?")) return;
        try {
          await write(session.items.filter((x) => x !== entry));
          if (!session.items.length) modal.close();
          else listItems();
        } catch (e) {
          problem.textContent = e.message;
        }
      };
      row.append(open, remove);
      items.append(row);
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    problem.textContent = "";
    const password = $("pass").value;
    if (!original && password !== $("confirm-pass").value) {
      problem.textContent = "Passphrases do not match.";
      return;
    }
    const name = $("entry").value.trim();
    if (saving && !name) {
      problem.textContent = "Enter a request name.";
      return;
    }
    $("proceed").disabled = true;
    $("pass").value = $("confirm-pass").value = "";
    const ticket = {};
    session = ticket;
    try {
      const entry = saving ? template(getDraft(), name) : null;
      const result = await unlock(original, password).catch(() => {
        throw Error("Incorrect passphrase or damaged saved data.");
      });
      if (!modal.open || session !== ticket) return;
      session = result;
      if (saving) {
        const others = session.items.filter((x) => x.name !== name);
        if (
          others.length !== session.items.length &&
          !confirm("Replace the saved request with this name?")
        ) {
          session = null;
          return;
        }
        await write([...others, entry]);
        modal.close();
        toast("Saved encrypted in this browser.");
      } else {
        form.hidden = true;
        listItems();
        timer = setTimeout(() => modal.close(), 60000);
      }
    } catch (e) {
      session = null;
      problem.textContent = e.message;
    } finally {
      $("proceed").disabled = false;
    }
  };
  $("save").onclick = () => show(true);
  $("saved").onclick = () => show(false);
  $("dismiss").onclick = () => modal.close();
  modal.onclose = clear;
  window.addEventListener("pagehide", () => {
    modal.close();
    clear();
  });
}
if (typeof document !== "undefined") setupVault();
