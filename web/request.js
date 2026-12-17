const CONTENT_TYPES = {
  json: "application/json",
  text: "text/plain; charset=utf-8",
  form: "application/x-www-form-urlencoded",
};

export function parseEndpoint(value) {
  const url = new URL(value.trim());
  if (url.username || url.password) throw Error("Use Authorization for credentials.");
  if (!["http:", "https:"].includes(url.protocol)) throw Error("Use an HTTP or HTTPS URL.");
  return url;
}

function requestBody({ method, bodyType, body }) {
  if (["GET", "HEAD"].includes(method) || bodyType === "none") return;
  if (bodyType === "json" && body.trim()) {
    try {
      JSON.parse(body);
    } catch {
      throw Error("The JSON request body is not valid.");
    }
  }
  return body;
}

function authorization({ authType, auth }) {
  if (authType === "bearer") return "Bearer " + auth.bearer;
  if (authType === "basic") {
    const bytes = new TextEncoder().encode(auth.username + ":" + auth.password);
    return "Basic " + btoa(String.fromCharCode(...bytes));
  }
}

function requestHeaders(draft, body) {
  // Match names case-insensitively while retaining the last spelling for cURL.
  const headers = new Map();
  for (const { enabled, key, value } of draft.rows.headers) {
    const name = key.trim();
    if (enabled && name) headers.set(name.toLowerCase(), [name, value]);
  }
  const credentials = authorization(draft);
  if (credentials) headers.set("authorization", ["Authorization", credentials]);
  if (body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", ["Content-Type", CONTENT_TYPES[draft.bodyType]]);
  }
  return Object.fromEntries(headers.values());
}

export function buildRequest(draft) {
  const url = parseEndpoint(draft.url);
  for (const { enabled, key, value } of draft.rows.params) {
    if (enabled && key.trim()) url.searchParams.append(key, value);
  }
  const body = requestBody(draft);
  return { method: draft.method, url: url.toString(), headers: requestHeaders(draft, body), body };
}
