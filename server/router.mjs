import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { forwardRequest, readBytes } from "./forward.mjs";

const sessionToken = randomBytes(32).toString("hex");
const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

async function serveAsset(path, response) {
  // Only serve the entry document, JS modules and CSS under web/.
  if (path !== "/" && !/^\/(?:vault\/)?[a-z-]+\.js$|^\/styles\/[a-z-]+\.css$/.test(path)) {
    return sendJson(response, 404, { error: "Not found" });
  }
  const file = path === "/" ? "index.html" : path.slice(1);
  const resource = new URL("../web/" + file, import.meta.url);
  let content = await readFile(resource, "utf8");
  let type = file.endsWith(".js") ? "text/javascript" : "text/css";
  if (path === "/") {
    type = "text/html";
    content = content
      .replace('data-mode="web"', 'data-mode="desktop"')
      .replace("Browser · CORS applies", "Local server");
  }
  response.writeHead(200, { "Content-Type": type + "; charset=utf-8" });
  response.end(content);
}

function serveSession(request, response) {
  const site = request.headers["sec-fetch-site"];
  if (site && site !== "same-origin") return sendJson(response, 403, { error: "Forbidden" });
  sendJson(response, 200, { token: sessionToken });
}

async function sendRequest(request, response) {
  const { headers } = request;
  if (headers.origin !== "http://" + headers.host || headers["x-http404-token"] !== sessionToken) {
    return sendJson(response, 403, { error: "Unauthorized local request." });
  }
  const body = await readBytes(request, "Request");
  const result = await forwardRequest(JSON.parse(body.toString("utf8")));
  sendJson(response, 200, result);
}

export async function route(request, response) {
  for (const [name, value] of Object.entries(securityHeaders)) response.setHeader(name, value);
  const localHost = "127.0.0.1:" + request.socket.localPort;
  if (request.headers.host !== localHost)
    return sendJson(response, 403, { error: "Use the local app address." });
  try {
    if (request.method === "GET" && request.url === "/api/session")
      return serveSession(request, response);
    if (request.method === "POST" && request.url === "/api/request")
      return await sendRequest(request, response);
    if (request.method === "GET") return await serveAsset(request.url, response);
    sendJson(response, 404, { error: "Not found" });
  } catch (error) {
    if (error.code === "ENOENT") return sendJson(response, 404, { error: "Not found" });
    sendJson(response, 400, { error: error.message || "Request failed" });
  }
}
