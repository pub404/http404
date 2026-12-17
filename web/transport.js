import { isBinary, MAX_BYTES, TIMEOUT_MS } from "./http.js";

export function runRequest(payload) {
  return document.documentElement.dataset.mode === "desktop"
    ? sendLocal(payload)
    : sendBrowser(payload);
}

async function sendLocal(payload) {
  const session = await fetch("/api/session", { cache: "no-store" });
  if (!session.ok) throw Error("Start HTTP404 and open the client again.");
  const { token } = await session.json();
  if (!token) throw Error("Missing local session.");
  const result = await fetch("/api/request", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-HTTP404-Token": token },
    body: JSON.stringify(payload),
  });
  return result.json();
}

async function sendBrowser(payload) {
  if (new URL(payload.url).protocol !== "https:")
    throw Error("Use HTTPS on the web. For local HTTP, use the desktop app.");
  const start = performance.now();
  const { method, headers, body } = payload;
  const response = await fetch(payload.url, {
    method,
    headers,
    body,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => {
    throw Error(
      "Request failed. Check the URL, network, redirects and CORS policy. Use the desktop client for APIs that block browser requests.",
    );
  });

  const bytes = await readBody(response.body);
  const contentType = response.headers.get("content-type") || "";
  const binary = isBinary(contentType);
  return {
    status: response.status,
    statusText: response.statusText,
    time: Math.round(performance.now() - start),
    size: bytes.length,
    headers: [...response.headers],
    body: binary ? toBase64(bytes) : new TextDecoder().decode(bytes),
    binary,
    contentType,
  };
}

async function readBody(stream) {
  const chunks = [];
  let size = 0;
  if (stream) {
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw Error("Response exceeds 10 MB.");
      }
      chunks.push(value);
    }
  }

  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

function toBase64(bytes) {
  // A multiple of three keeps padding out of intermediate chunks.
  const chunkSize = 3 * 8192;
  let encoded = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    encoded += btoa(String.fromCharCode(...chunk));
  }
  return encoded;
}
