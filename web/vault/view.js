import { byId, element } from "../dom.js";

function instructions(saving, hasCollection) {
  if (!saving)
    return hasCollection
      ? "Unlock on this device. Opening a request fills a new tab without sending it."
      : "No requests saved in this browser.";
  const scope =
    "Only the name, method, URL and query parameters are encrypted in this browser. Keep secrets out of these fields. Headers, authorization, body and responses are excluded.";
  return hasCollection
    ? scope
    : scope + " Choose a unique passphrase. There is no recovery if lost.";
}

export function prepareDialog(saving, hasCollection, name) {
  byId("vault-title").textContent = saving ? "Save request" : "Saved requests";
  byId("label").hidden = !saving;
  byId("entry").required = saving;
  byId("entry").value = saving ? name : "";
  byId("repeat").hidden = hasCollection;
  byId("confirm-pass").required = !hasCollection;
  byId("proceed").textContent = saving ? "Encrypt and save" : "Unlock";
  byId("proceed").disabled = false;
  byId("unlock").hidden = !saving && !hasCollection;
  byId("explain").textContent = instructions(saving, hasCollection);
}

export function showEntries(entries, openEntry, deleteEntry) {
  byId("unlock").hidden = true;
  const container = byId("items");
  container.replaceChildren();
  for (const entry of entries) {
    const row = element("div", "saved-row");
    const open = element("button", "outline", entry.method + " · " + entry.name);
    open.onclick = () => openEntry(entry);
    const remove = element("button", "quiet", "Delete");
    remove.onclick = () => deleteEntry(entry);
    row.append(open, remove);
    container.append(row);
  }
}
