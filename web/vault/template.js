import { parseEndpoint } from "../request.js";
import { emptyDraft } from "../draft.js";
const sensitiveName =
  /token|secret|password|passwd|authorization|signature|cookie|credential|api.?key|session|^key$|^sig$/i;

export function createTemplate(draft, name) {
  const url = parseEndpoint(draft.url);
  const keys = [...url.searchParams.keys(), ...draft.rows.params.map((row) => row.key)];
  if (url.hash || keys.some((key) => sensitiveName.test(key.trim()))) {
    throw Error("Remove credentials, sensitive parameters and URL fragments before saving.");
  }
  // Allowlist fields so adding a new editor input never silently persists it.
  return {
    name,
    method: draft.method,
    url: draft.url.trim(),
    params: draft.rows.params.map(({ enabled, key, value }) => ({
      enabled,
      key,
      value,
    })),
  };
}

export function restoreDraft(entry) {
  const draft = emptyDraft();
  draft.method = entry.method;
  draft.url = entry.url;
  draft.rows.params = structuredClone(entry.params);
  return draft;
}
