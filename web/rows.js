import { byId, element } from "./dom.js";
import { emptyRow } from "./draft.js";

function cell(label, value, placeholder, onChange) {
  const input = element("input");
  input.autocomplete = "off";
  input.spellcheck = false;
  input.value = value;
  input.placeholder = placeholder;
  input.setAttribute("aria-label", label);
  input.oninput = () => onChange(input.value);
  return input;
}

function rowControls(row, isHeader, updateCount, removeRow) {
  const controls = element("div", "param-row");
  const enabled = element("input");
  enabled.type = "checkbox";
  enabled.checked = row.enabled;
  enabled.setAttribute("aria-label", "Enable row");
  enabled.onchange = () => {
    row.enabled = enabled.checked;
    updateCount();
  };
  const key = cell("Key", row.key, isHeader ? "Content-Type" : "Parameter", (value) => {
    row.key = value;
    updateCount();
  });
  const value = cell("Value", row.value, isHeader ? "application/json" : "Value", (text) => {
    row.value = text;
  });
  const remove = element("button", "remove", "×");
  remove.title = "Remove row";
  remove.onclick = removeRow;
  controls.append(enabled, key, value, remove);
  return controls;
}

export function renderRows(type, rows) {
  const container = byId(type + "-rows");
  const heading = element("div", "param-row param-head");
  for (const label of ["", "Key", "Value", ""]) heading.append(element("span", "", label));
  container.replaceChildren(heading);
  function updateCount() {
    byId(type + "-count").textContent = rows.filter((row) => row.enabled && row.key.trim()).length;
  }
  for (const row of rows) {
    const remove = () => {
      rows.splice(rows.indexOf(row), 1);
      if (!rows.length) rows.push(emptyRow());
      renderRows(type, rows);
    };
    container.append(rowControls(row, type === "headers", updateCount, remove));
  }
  updateCount();
}
