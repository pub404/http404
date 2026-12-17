import { byId, copyText, toast } from "./dom.js";
import { bindEditor, displayDraft, showRequestPanel } from "./editor.js";
import { renderTabs, renameTab, tabName } from "./tabs.js";
import { emptyDraft } from "./draft.js";
import { buildRequest } from "./request.js";
import { curlCommand } from "./curl.js";
import { runRequest } from "./transport.js";
import { renderResponse } from "./response.js";
import { createHistory } from "./history.js";
import { bindVault } from "./vault/dialog.js";

const tabs = [];
let activeTab;
const getActiveTab = () => activeTab;
const recordRequest = createHistory(openTab);

function refreshTabs() {
  renderTabs(tabs, activeTab, activate, closeTab, renameActiveTab);
}

function renameActiveTab() {
  renameTab(activeTab, refreshTabs);
}

function activate(tab) {
  if (tab === activeTab) return;
  activeTab = tab;
  displayDraft(tab.draft);
  showRequestPanel(tab.requestMode);
  refreshTabs();
  renderResponse(tab);
  document
    .querySelector(".workspace-tab.selected")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function openTab(draft = emptyDraft(), name = "", response = null) {
  const tab = {
    draft: structuredClone(draft),
    name,
    response,
    busy: false,
    requestMode: "params",
    responseMode: "pretty",
  };
  tabs.push(tab);
  activate(tab);
}

function closeTab(tab) {
  const index = tabs.indexOf(tab);
  if (index < 0) return;
  tabs.splice(index, 1);
  if (!tabs.length) return openTab();
  if (tab === activeTab) return activate(tabs[index] ?? tabs.at(-1));
  refreshTabs();
}

async function send() {
  // The user can edit or switch tabs while this request is in flight.
  const tab = activeTab;
  if (tab.busy) return;
  const draft = structuredClone(tab.draft);
  let request;
  try {
    request = buildRequest(draft);
  } catch (error) {
    tab.response = { error: error.message };
    renderResponse(tab);
    return;
  }
  tab.busy = true;
  refreshTabs();
  renderResponse(tab);
  try {
    tab.response = await runRequest(request);
  } catch (error) {
    tab.response = { error: error.message };
  } finally {
    tab.busy = false;
    recordRequest({ draft, url: request.url, response: tab.response });
    refreshTabs();
    if (activeTab === tab) renderResponse(tab);
  }
}

function newRequest() {
  openTab();
  byId("url").focus();
}

byId("new").onclick = newRequest;
byId("add-tab").onclick = newRequest;
byId("rename-tab").onclick = renameActiveTab;
byId("duplicate-tab").onclick = () => openTab(activeTab.draft, tabName(activeTab) + " copy");
byId("send").onclick = send;
byId("copycurl").onclick = () => {
  try {
    copyText(curlCommand(buildRequest(activeTab.draft)));
  } catch (error) {
    toast(error.message);
  }
};
byId("theme").onclick = () => {
  const light = document.body.classList.toggle("light");
  byId("theme").textContent = light ? "☾" : "☀";
};

bindEditor(getActiveTab, refreshTabs, send);
bindVault(getActiveTab, openTab);
openTab({ ...emptyDraft(), url: byId("url").value });
