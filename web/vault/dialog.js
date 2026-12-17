import { byId, toast } from "../dom.js";
import { tabName } from "../tabs.js";
import { createTemplate, restoreDraft } from "./template.js";
import { readCollection, openCollection, writeCollection } from "./storage.js";
import { prepareDialog, showEntries } from "./view.js";

const dialog = byId("vault");
const form = byId("unlock");
const AUTO_LOCK_MS = 60_000;

function readPassword() {
  const password = byId("pass").value;
  const confirmation = byId("confirm-pass");
  if (confirmation.required && confirmation.value !== password)
    throw Error("Passphrases do not match.");
  byId("pass").value = "";
  confirmation.value = "";
  return password;
}

async function saveEntry(session, entry, signal) {
  const remaining = session.items.filter((item) => item.name !== entry.name);
  const replacing = remaining.length !== session.items.length;
  if (replacing && !confirm("Replace the saved request with this name?")) return;
  await writeCollection(session, [...remaining, entry], signal);
  dialog.close();
  toast("Saved encrypted in this browser.");
}

function browse(session, openTab, signal) {
  function restore(entry) {
    openTab(restoreDraft(entry), entry.name);
    dialog.close();
  }
  async function remove(entry) {
    if (!confirm("Delete this saved request?")) return;
    try {
      await writeCollection(
        session,
        session.items.filter((item) => item !== entry),
        signal,
      );
      if (!session.items.length) dialog.close();
      else showEntries(session.items, restore, remove);
    } catch (error) {
      if (!signal.aborted) byId("problem").textContent = error.message;
    }
  }
  showEntries(session.items, restore, remove);
  const timeout = setTimeout(() => dialog.close(), AUTO_LOCK_MS);
  signal.addEventListener("abort", () => clearTimeout(timeout), { once: true });
}

async function submitDialog(event, { saving, tab, openTab, original, signal }) {
  event.preventDefault();
  byId("problem").textContent = "";
  byId("proceed").disabled = true;
  try {
    const name = byId("entry").value.trim();
    if (saving && !name) throw Error("Enter a request name.");
    const entry = saving ? createTemplate(tab.draft, name) : null;
    const session = await openCollection(original, readPassword());
    if (signal.aborted || !dialog.open) return;
    if (saving) await saveEntry(session, entry, signal);
    else browse(session, openTab, signal);
  } catch (error) {
    if (!signal.aborted) byId("problem").textContent = error.message;
  } finally {
    if (!signal.aborted) byId("proceed").disabled = false;
  }
}

function showDialog(saving, tab, openTab) {
  let original;
  try {
    original = readCollection();
  } catch {
    toast("Encrypted storage unavailable in this browser.");
    return;
  }
  prepareDialog(saving, Boolean(original), tabName(tab));
  const lifetime = new AbortController();
  const { signal } = lifetime;
  dialog.onclose = () => {
    lifetime.abort();
    dialog.onclose = null;
    form.onsubmit = null;
    form.reset();
    byId("items").replaceChildren();
    byId("problem").textContent = "";
  };
  form.onsubmit = (event) => submitDialog(event, { saving, tab, openTab, original, signal });
  dialog.showModal();
}

export function bindVault(getTab, openTab) {
  byId("save").onclick = () => showDialog(true, getTab(), openTab);
  byId("saved").onclick = () => showDialog(false, getTab(), openTab);
  byId("dismiss").onclick = () => dialog.close();
  window.addEventListener("pagehide", () => dialog.close());
}
