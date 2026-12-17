export const byId = (id) => document.getElementById(id);

export function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}
let toastTimer;

export function toast(message) {
  const notice = byId("toast");
  notice.textContent = message;
  notice.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => notice.classList.remove("show"), 2200);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard");
  } catch {
    toast("Clipboard unavailable");
  }
}
