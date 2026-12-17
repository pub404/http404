import { byId, element } from "./dom.js";

export function tabName({ name, draft }) {
  if (name) return name;
  try {
    const url = new URL(draft.url);
    return url.pathname === "/"
      ? url.hostname
      : url.pathname.split("/").filter(Boolean).slice(-2).join("/");
  } catch {
    return "New request";
  }
}

function tabButton(tab, selected, activate, close, rename) {
  const container = element("div", "workspace-tab");
  container.classList.toggle("selected", selected);
  const button = element("button", "select-tab");
  button.setAttribute("role", "tab");
  button.setAttribute("aria-selected", String(selected));
  button.title = tabName(tab) + " — " + (tab.draft.url || "No URL");
  button.append(
    element("span", "tab-method", tab.draft.method),
    element("span", "tab-label", tabName(tab)),
  );
  if (tab.busy) button.append(element("span", "tab-running"));
  button.onclick = () => activate(tab);
  button.ondblclick = rename;
  const remove = element("button", "close-tab", "×");
  remove.title = "Close " + tabName(tab);
  remove.setAttribute("aria-label", remove.title);
  remove.onclick = () => close(tab);
  container.append(button, remove);
  return container;
}

export function renderTabs(tabs, active, activate, close, rename) {
  const buttons = tabs.map((tab) => tabButton(tab, tab === active, activate, close, rename));
  byId("open-tabs").replaceChildren(...buttons);
  byId("request-title").textContent = tabName(active);
}

export function renameTab(tab, refresh) {
  const title = byId("request-title");
  const input = element("input", "rename-input");
  input.setAttribute("aria-label", "Request name");
  input.value = tabName(tab);
  title.replaceChildren(input);
  input.focus();
  input.select();
  let finished = false;
  function finish(save) {
    if (finished) return;
    finished = true;
    if (save) tab.name = input.value.trim();
    refresh();
  }
  input.onkeydown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") finish(false);
  };
  input.onblur = () => finish(true);
}
