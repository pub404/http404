import { byId, element, copyText } from "./dom.js";

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 ** 2).toFixed(1) + " MB";
}

function responseText(response, mode) {
  if (mode === "headers")
    return response.headers.map(([key, value]) => key + ": " + value).join("\n");
  if (mode !== "pretty" || response.binary) return response.body;
  try {
    return JSON.stringify(JSON.parse(response.body), null, 2);
  } catch {
    return response.body;
  }
}

function headerTable(headers) {
  const table = element("table", "header-table");
  for (const [name, value] of headers) {
    const row = element("tr");
    row.append(element("td", "", name), element("td", "", value));
    table.append(row);
  }
  return table;
}

function emptyState() {
  const panel = element("div", "empty");
  panel.append(
    element("div", "empty-icon", "↳"),
    element("strong", "", "No response yet"),
    element("p", "", "Send your first request to inspect its response."),
  );
  return panel;
}

function responseContent({ busy, response, responseMode }) {
  if (busy) return element("div", "empty", "Waiting for server…");
  if (!response) return emptyState();
  if (response.error) return element("div", "error", response.error);
  if (responseMode === "headers") return headerTable(response.headers);
  if (response.binary)
    return element(
      "div",
      "empty",
      "Binary response (" + response.contentType + "). Use Download to save the original bytes.",
    );
  return element("pre", "", responseText(response, responseMode) || "(Empty response body)");
}

function renderMetrics(response) {
  const metrics = byId("metrics");
  metrics.replaceChildren();
  if (!response || response.error) return;
  const statusClass = response.status >= 400 ? "status bad" : "status";
  metrics.append(
    element("span", statusClass, response.status + " " + response.statusText),
    element("span", "", response.time + " ms"),
    element("span", "", formatSize(response.size)),
  );
}

export function renderResponse(tab) {
  const { busy, response, responseMode } = tab;
  const send = byId("send");
  send.disabled = busy;
  send.textContent = busy ? "Sending…" : "Send ";
  if (!busy) send.append(element("span", "", "↗"));
  const disabled = busy || !response || Boolean(response.error);
  byId("copy").disabled = disabled;
  byId("download").disabled = disabled;
  for (const button of document.querySelectorAll("[data-response]")) {
    button.classList.toggle("active", button.dataset.response === responseMode);
    button.onclick = () => {
      tab.responseMode = button.dataset.response;
      renderResponse(tab);
    };
  }
  byId("copy").onclick = () => copyText(responseText(response, responseMode));
  byId("download").onclick = () => downloadResponse(response);
  renderMetrics(busy ? null : response);
  byId("response-content").replaceChildren(responseContent(tab));
}

function downloadResponse(response) {
  const data = response.binary
    ? Uint8Array.from(atob(response.body), (c) => c.charCodeAt(0))
    : response.body;
  const blob = new Blob([data], {
    type: response.contentType || "application/octet-stream",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "response." +
    (/json/i.test(response.contentType)
      ? "json"
      : /text/i.test(response.contentType)
        ? "txt"
        : "bin");
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
