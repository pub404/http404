import { byId, element } from "./dom.js";
import { renderRows } from "./rows.js";
import { emptyRow } from "./draft.js";

const authFields = {
  none: [],
  bearer: [["bearer", "Token", "password"]],
  basic: [
    ["username", "Username", "text"],
    ["password", "Password", "password"],
  ],
};

function renderAuth(draft) {
  const container = byId("auth-fields");
  container.replaceChildren();
  for (const [key, label, type] of authFields[draft.authType]) {
    const input = element("input");
    input.type = type;
    input.placeholder = label;
    input.autocomplete = "off";
    input.value = draft.auth[key];
    input.setAttribute("aria-label", label);
    input.oninput = () => (draft.auth[key] = input.value);
    container.append(input);
  }
}

export function showRequestPanel(mode) {
  for (const button of document.querySelectorAll("[data-tab]")) {
    const selected = button.dataset.tab === mode;
    button.classList.toggle("active", selected);
    byId(button.dataset.tab).classList.toggle("hidden", !selected);
  }
}

export function displayDraft(draft) {
  byId("method").value = draft.method;
  byId("url").value = draft.url;
  byId("auth-type").value = draft.authType;
  byId("body-type").value = draft.bodyType;
  byId("body-value").value = draft.body;
  byId("body-value").disabled = draft.bodyType === "none";
  for (const type of ["params", "headers"]) renderRows(type, draft.rows[type]);
  renderAuth(draft);
}

export function bindEditor(getTab, onTitleChanged, send) {
  byId("method").onchange = (event) => {
    getTab().draft.method = event.target.value;
    onTitleChanged();
  };
  byId("url").oninput = (event) => {
    getTab().draft.url = event.target.value;
    onTitleChanged();
  };
  byId("url").onkeydown = (event) => {
    if (event.key === "Enter") send();
  };
  byId("body-value").oninput = (event) => (getTab().draft.body = event.target.value);
  byId("body-type").onchange = (event) => {
    getTab().draft.bodyType = event.target.value;
    byId("body-value").disabled = event.target.value === "none";
  };
  byId("auth-type").onchange = (event) => {
    const { draft } = getTab();
    draft.authType = event.target.value;
    renderAuth(draft);
  };
  for (const button of document.querySelectorAll("[data-tab]")) {
    button.onclick = () => {
      getTab().requestMode = button.dataset.tab;
      showRequestPanel(button.dataset.tab);
    };
  }
  for (const button of document.querySelectorAll("[data-add]")) {
    button.onclick = () => {
      const type = button.dataset.add;
      const rows = getTab().draft.rows[type];
      rows.push(emptyRow());
      renderRows(type, rows);
      byId(type + "-rows")
        .lastElementChild.querySelector('[aria-label="Key"]')
        .focus();
    };
  }
}
