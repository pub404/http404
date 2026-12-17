import { byId, element } from "./dom.js";

const MAX_HISTORY = 40;

export function createHistory(openTab) {
  const entries = [];
  const container = byId("history");
  function historyButton({ draft, url, response }) {
    const button = element("button");
    const { hostname, pathname, search } = new URL(url);
    button.title = url;
    button.append(
      element("strong", "", draft.method),
      element("span", "", hostname + pathname + search),
    );
    button.onclick = () => openTab(draft, "", response);
    return button;
  }
  byId("clear").onclick = () => {
    entries.length = 0;
    container.replaceChildren(element("p", "", "Requests you send will appear here."));
  };
  return function recordRequest(entry) {
    entries.unshift(entry);
    if (entries.length > MAX_HISTORY) entries.pop();
    container.replaceChildren(...entries.map(historyButton));
  };
}
