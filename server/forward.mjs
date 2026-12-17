import http from "node:http";
import https from "node:https";
import { MAX_BYTES, TIMEOUT_MS, isBinary } from "../web/http.js";
import { parseEndpoint } from "../web/request.js";

const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const MANAGED_HEADERS = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "upgrade",
  "proxy-authorization",
  "proxy-connection",
  "accept-encoding",
]);

export async function readBytes(stream, label) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > MAX_BYTES) throw Error(label + " exceeds 10 MB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function outgoingHeaders(input, body) {
  const headers = Object.create(null);
  for (const [name, value] of Object.entries(input ?? {})) {
    if (!MANAGED_HEADERS.has(name.toLowerCase())) headers[name] = String(value);
  }
  headers["Accept-Encoding"] = "identity";
  if (body) headers["Content-Length"] = body.length;
  return headers;
}

function headerPairs(rawHeaders) {
  // Preserve duplicate headers, including Set-Cookie.
  const pairs = [];
  for (let index = 0; index < rawHeaders.length; index += 2) {
    pairs.push([rawHeaders[index], rawHeaders[index + 1]]);
  }
  return pairs;
}

async function collectResponse(response, start) {
  const bytes = await readBytes(response, "Response");
  const contentType = response.headers["content-type"] || "";
  const binary = isBinary(contentType);
  return {
    status: response.statusCode,
    statusText: response.statusMessage,
    time: Math.round(performance.now() - start),
    size: bytes.length,
    headers: headerPairs(response.rawHeaders),
    body: bytes.toString(binary ? "base64" : "utf8"),
    binary,
    contentType,
  };
}

export function forwardRequest(payload) {
  const url = parseEndpoint(payload.url);
  const { method } = payload;
  if (!METHODS.has(method)) throw Error("Unsupported method.");
  const hasBody = typeof payload.body === "string" && !["GET", "HEAD"].includes(method);
  const body = hasBody ? Buffer.from(payload.body) : undefined;
  const headers = outgoingHeaders(payload.headers, body);
  const client = url.protocol === "https:" ? https : http;
  const start = performance.now();
  return new Promise((resolve, reject) => {
    const request = client.request(url, { method, headers }, (response) =>
      resolve(collectResponse(response, start)),
    );
    const timeout = setTimeout(
      () => request.destroy(Error("Request timed out after 30 seconds.")),
      TIMEOUT_MS,
    );
    request.on("close", () => clearTimeout(timeout));
    request.on("error", reject);
    request.end(body);
  });
}
