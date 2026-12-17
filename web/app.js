const $ = (id) => document.getElementById(id);
let history = [],
  response = null,
  responseMode = "pretty";
const blank = () => ({ enabled: true, key: "", value: "" });
let rows = { params: [blank()], headers: [blank()] };
let auth = { bearer: "", username: "", password: "" };
let tabs = [],
  activeId = null,
  nextId = 1,
  requestMode = "params";
const emptyDraft = () => ({
  method: "GET",
  url: "",
  rows: { params: [blank()], headers: [blank()] },
  auth: { bearer: "", username: "", password: "" },
  authType: "none",
  bodyType: "none",
  body: "",
});
const current = () => tabs.find((t) => t.id === activeId);
function automaticName(d) {
  try {
    const u = new URL(d.url);
    return u.pathname === "/"
      ? u.hostname
      : u.pathname.split("/").filter(Boolean).slice(-2).join("/");
  } catch {
    return "New request";
  }
}
function tabName(t) {
  return t.name || automaticName(t.draft);
}
function snapshot() {
  const t = current();
  if (t) {
    t.draft = getDraft();
    t.requestMode = requestMode;
    t.responseMode = responseMode;
  }
}
function renderTabs() {
  const root = $("open-tabs");
  root.replaceChildren();
  for (const t of tabs) {
    const active = t.id === activeId;
    const wrap = create("div", "workspace-tab" + (active ? " selected" : ""));
    const btn = create("button", "select-tab");
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(active));
    btn.title = tabName(t) + " — " + (t.draft.url || "No URL");
    btn.append(
      create("span", "tab-method", t.draft.method),
      create("span", "tab-label", tabName(t)),
    );
    if (t.busy) btn.append(create("span", "tab-running"));
    btn.onclick = () => activate(t.id);
    btn.ondblclick = () => {
      activate(t.id);
      renameTab();
    };
    const close = create("button", "close-tab", "×");
    close.title = "Close " + tabName(t);
    close.setAttribute("aria-label", close.title);
    close.onclick = () => closeTab(t.id);
    wrap.append(btn, close);
    root.append(wrap);
  }
  const t = current();
  if (t) $("request-title").textContent = tabName(t);
}
function setRequestMode(mode) {
  requestMode = mode;
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) => b.classList.toggle("active", b.dataset.tab === mode));
  document
    .querySelectorAll(".tab")
    .forEach((t) => t.classList.toggle("hidden", t.id !== mode));
}
function setResponseMode(mode) {
  responseMode = mode;
  document
    .querySelectorAll("[data-response]")
    .forEach((b) => b.classList.toggle("active", b.dataset.response === mode));
}
function activate(id) {
  if (id === activeId) return;
  snapshot();
  const t = tabs.find((x) => x.id === id);
  if (!t) return;
  activeId = id;
  setDraft(t.draft);
  setRequestMode(t.requestMode);
  setResponseMode(t.responseMode);
  response = t.response;
  renderTabs();
  renderResponse();
  document
    .querySelector(".workspace-tab.selected")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function addTab(draft = emptyDraft(), name = "", res = null) {
  snapshot();
  const t = {
    id: nextId++,
    name,
    draft: structuredClone(draft),
    response: res,
    busy: false,
    requestMode: "params",
    responseMode: "pretty",
  };
  tabs.push(t);
  activate(t.id);
  return t;
}
function closeTab(id) {
  const i = tabs.findIndex((x) => x.id === id);
  if (i < 0) return;
  const wasActive = id === activeId;
  if (wasActive) activeId = null;
  tabs.splice(i, 1);
  if (!tabs.length) addTab();
  else if (wasActive) activate(tabs[Math.min(i, tabs.length - 1)].id);
  else renderTabs();
}
function renameTab() {
  const t = current();
  if (!t) return;
  const title = $("request-title");
  const input = create("input", "rename-input");
  input.setAttribute("aria-label", "Request name");
  input.value = tabName(t);
  title.replaceChildren(input);
  input.focus();
  input.select();
  let finished = false;
  function finish(save) {
    if (finished) return;
    finished = true;
    if (save) t.name = input.value.trim();
    renderTabs();
  }
  input.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      finish(true);
    } else if (e.key === "Escape") finish(false);
  };
  input.onblur = () => finish(true);
}

function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").classList.remove("show"), 2200);
}
function create(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
function updateCount(type) {
  $(type + "-count").textContent = rows[type].filter(
    (r) => r.enabled && r.key.trim(),
  ).length;
}
function renderRows(type) {
  const wrap = $(type + "-rows");
  wrap.replaceChildren();
  const head = create("div", "param-row param-head");
  ["", "Key", "Value", ""].forEach((s) => head.append(create("span", "", s)));
  wrap.append(head);
  rows[type].forEach((row, i) => {
    const div = create("div", "param-row");
    const enabled = create("input");
    enabled.type = "checkbox";
    enabled.checked = row.enabled;
    enabled.setAttribute("aria-label", "Enable row");
    enabled.onchange = () => {
      row.enabled = enabled.checked;
      updateCount(type);
    };
    const key = create("input");
    key.autocomplete = "off";
    key.placeholder = type === "headers" ? "Content-Type" : "Parameter";
    key.value = row.key;
    key.setAttribute("aria-label", "Key");
    key.oninput = () => {
      row.key = key.value;
      updateCount(type);
    };
    const value = create("input");
    value.autocomplete = "off";
    value.spellcheck = false;
    value.placeholder = type === "headers" ? "application/json" : "Value";
    value.value = row.value;
    value.setAttribute("aria-label", "Value");
    value.oninput = () => (row.value = value.value);
    const remove = create("button", "remove", "×");
    remove.title = "Remove row";
    remove.onclick = () => {
      rows[type].splice(i, 1);
      if (!rows[type].length) rows[type].push(blank());
      renderRows(type);
    };
    div.append(enabled, key, value, remove);
    wrap.append(div);
  });
  updateCount(type);
}
function renderAuth() {
  const wrap = $("auth-fields");
  wrap.replaceChildren();
  const type = $("auth-type").value;
  const fields =
    type === "bearer"
      ? [["bearer", "Token", "password"]]
      : type === "basic"
        ? [
            ["username", "Username", "text"],
            ["password", "Password", "password"],
          ]
        : [];
  fields.forEach(([key, placeholder, t]) => {
    const el = create("input");
    el.type = t;
    el.placeholder = placeholder;
    el.value = auth[key];
    el.autocomplete = "off";
    el.setAttribute("aria-label", placeholder);
    el.oninput = () => (auth[key] = el.value);
    wrap.append(el);
  });
}
function getDraft() {
  return {
    method: $("method").value,
    url: $("url").value,
    rows: structuredClone(rows),
    auth: structuredClone(auth),
    authType: $("auth-type").value,
    bodyType: $("body-type").value,
    body: $("body-value").value,
  };
}
function setDraft(d) {
  $("method").value = d.method;
  $("url").value = d.url;
  rows = structuredClone(d.rows);
  auth = structuredClone(d.auth);
  $("auth-type").value = d.authType;
  $("body-type").value = d.bodyType;
  $("body-value").value = d.body;
  $("body-value").disabled = d.bodyType === "none";
  renderRows("params");
  renderRows("headers");
  renderAuth();
}
function build() {
  const draft = getDraft();
  const url = new URL(draft.url.trim());
  if (url.username || url.password)
    throw Error("Use Authorization for credentials.");
  if (!["http:", "https:"].includes(url.protocol))
    throw Error("Use an HTTP or HTTPS URL.");
  for (const r of rows.params)
    if (r.enabled && r.key.trim()) url.searchParams.append(r.key, r.value);
  const headers = Object.create(null);
  function put(k, v) {
    const existing = Object.keys(headers).find(
      (h) => h.toLowerCase() === k.toLowerCase(),
    );
    if (existing) delete headers[existing];
    headers[k] = v;
  }
  for (const r of rows.headers)
    if (r.enabled && r.key.trim()) put(r.key.trim(), r.value);
  if (draft.authType === "bearer")
    put("Authorization", "Bearer " + auth.bearer);
  if (draft.authType === "basic") {
    const bytes = new TextEncoder().encode(auth.username + ":" + auth.password);
    put("Authorization", "Basic " + btoa(String.fromCharCode(...bytes)));
  }
  let body;
  if (!["GET", "HEAD"].includes(draft.method) && draft.bodyType !== "none") {
    body = draft.body;
    if (draft.bodyType === "json" && body.trim())
      try {
        JSON.parse(body);
      } catch {
        throw Error("The JSON request body is not valid.");
      }
    const ct = {
      json: "application/json",
      text: "text/plain; charset=utf-8",
      form: "application/x-www-form-urlencoded",
    }[draft.bodyType];
    if (!Object.keys(headers).some((h) => h.toLowerCase() === "content-type"))
      put("Content-Type", ct);
  }
  return { method: draft.method, url: url.toString(), headers, body };
}
function renderHistory() {
  const h = $("history");
  h.replaceChildren();
  if (!history.length) {
    h.append(create("p", "", "Requests you send will appear here."));
    return;
  }
  history.forEach((entry) => {
    const btn = create("button");
    const name =
      new URL(entry.url).hostname +
      new URL(entry.url).pathname +
      new URL(entry.url).search;
    btn.title = entry.url;
    btn.append(
      create("strong", "", entry.draft.method),
      create("span", "", name),
    );
    btn.onclick = () => addTab(entry.draft, "", entry.response);
    h.append(btn);
  });
}
function formatSize(n) {
  return n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1048576).toFixed(1) + " MB";
}
function renderResponse() {
  const area = $("response-content");
  area.replaceChildren();
  $("metrics").replaceChildren();
  const t = current();
  const busy = Boolean(t?.busy);
  $("send").disabled = busy;
  $("send").replaceChildren(
    document.createTextNode(busy ? "Sending…" : "Send "),
  );
  if (!busy) $("send").append(create("span", "", "↗"));
  $("copy").disabled = busy || !response || Boolean(response.error);
  $("download").disabled = busy || !response || Boolean(response.error);
  if (busy) {
    area.append(create("div", "empty", "Waiting for server…"));
    return;
  }
  if (!response) {
    const div = create("div", "empty");
    div.append(
      create("div", "empty-icon", "↳"),
      create("strong", "", "No response yet"),
      create("p", "", "Send your first request to inspect its response."),
    );
    area.append(div);
    return;
  }
  if (response.error) {
    area.append(create("div", "error", response.error));
    return;
  }
  $("metrics").append(
    create(
      "span",
      "status" + (response.status >= 400 ? " bad" : ""),
      response.status + " " + response.statusText,
    ),
    create("span", "", response.time + " ms"),
    create("span", "", formatSize(response.size)),
  );
  if (responseMode === "headers") {
    const table = create("table", "header-table");
    response.headers.forEach(([k, v]) => {
      const tr = create("tr");
      tr.append(create("td", "", k), create("td", "", v));
      table.append(tr);
    });
    area.append(table);
    return;
  }
  let output = response.body;
  if (response.binary) {
    area.append(
      create(
        "div",
        "empty",
        "Binary response (" +
          response.contentType +
          "). Use Download to save the original bytes.",
      ),
    );
    return;
  }
  if (responseMode === "pretty")
    try {
      output = JSON.stringify(JSON.parse(output), null, 2);
    } catch {}
  area.append(create("pre", "", output || "(Empty response body)"));
}
async function send() {
  const t = current();
  if (!t || t.busy) return;
  let payload;
  try {
    payload = build();
  } catch (e) {
    t.response = response = { error: e.message };
    renderResponse();
    return;
  }
  snapshot();
  const draft = structuredClone(t.draft);
  t.busy = true;
  renderTabs();
  renderResponse();
  let result;
  try {
    result = await runRequest(payload);
  } catch (e) {
    result = { error: e.message };
  } finally {
    t.busy = false;
    t.response = result;
    history.unshift({ draft, url: payload.url, response: result });
    history = history.slice(0, 40);
    renderHistory();
    renderTabs();
    if (activeId === t.id) {
      response = result;
      renderResponse();
    }
  }
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard");
  } catch {
    toast("Clipboard unavailable");
  }
}
function quote(s) {
  return "'" + String(s).replaceAll("'", "'\\''") + "'";
}
$("copycurl").onclick = () => {
  try {
    const p = build();
    let cmd = "curl -X " + p.method + " " + quote(p.url);
    for (const [k, v] of Object.entries(p.headers))
      cmd += " \\\n  -H " + quote(k + ": " + v);
    if (p.body !== undefined) cmd += " \\\n  --data-raw " + quote(p.body);
    copy(cmd);
  } catch (e) {
    toast(e.message);
  }
};
$("send").onclick = send;
$("url").onkeydown = (e) => {
  if (e.key === "Enter") send();
};
$("copy").onclick = () => {
  if (!response) return;
  let text = response.body;
  if (responseMode === "headers")
    text = response.headers.map(([k, v]) => k + ": " + v).join("\n");
  else if (responseMode === "pretty" && !response.binary)
    try {
      text = JSON.stringify(JSON.parse(text), null, 2);
    } catch {}
  copy(text);
};
$("download").onclick = () => {
  if (!response) return;
  const data = response.binary
    ? Uint8Array.from(atob(response.body), (c) => c.charCodeAt(0))
    : response.body;
  const blob = new Blob([data], {
    type: response.contentType || "application/octet-stream",
  });
  const url = URL.createObjectURL(blob);
  const a = create("a");
  a.href = url;
  a.download =
    "response." +
    (/json/i.test(response.contentType)
      ? "json"
      : /text/i.test(response.contentType)
        ? "txt"
        : "bin");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("clear").onclick = () => {
  history = [];
  renderHistory();
};
$("new").onclick = $("add-tab").onclick = () => {
  addTab();
  $("url").focus();
};
$("rename-tab").onclick = renameTab;
$("duplicate-tab").onclick = () => {
  snapshot();
  const t = current();
  addTab(t.draft, tabName(t) + " copy");
};
$("method").onchange = $("url").oninput = () => {
  snapshot();
  renderTabs();
};
$("theme").onclick = () => {
  document.body.classList.toggle("light");
  $("theme").textContent = document.body.classList.contains("light")
    ? "☾"
    : "☀";
};
document.querySelectorAll("[data-add]").forEach(
  (btn) =>
    (btn.onclick = () => {
      const t = btn.dataset.add;
      rows[t].push(blank());
      renderRows(t);
      $(t + "-rows").lastElementChild.children[1].focus();
    }),
);
document
  .querySelectorAll("[data-tab]")
  .forEach((btn) => (btn.onclick = () => setRequestMode(btn.dataset.tab)));
document.querySelectorAll("[data-response]").forEach(
  (btn) =>
    (btn.onclick = () => {
      setResponseMode(btn.dataset.response);
      renderResponse();
    }),
);
$("auth-type").onchange = renderAuth;
$("body-type").onchange = () =>
  ($("body-value").disabled = $("body-type").value === "none");
addTab(getDraft());
