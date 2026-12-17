import http from "node:http";
import https from "node:https";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
const root = path.dirname(fileURLToPath(import.meta.url));
const token = randomBytes(32).toString("hex");
const MAX = 10 * 1024 * 1024;
const port = Number(process.env.PORT || 4040);
const address = "127.0.0.1";
const mime = {
  "/vault.js": "text/javascript; charset=utf-8",
  "/transport.js": "text/javascript; charset=utf-8",
  "/": "text/html; charset=utf-8",
  "/app.js": "text/javascript; charset=utf-8",
  "/style.css": "text/css; charset=utf-8",
};
const json = (res, code, payload) => {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
};
async function readJson(req) {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > MAX) throw Error("Request exceeds 10 MB");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function forward(data) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const url = new URL(data.url);
    if (!["http:", "https:"].includes(url.protocol))
      return reject(Error("Use an HTTP or HTTPS URL."));
    if (url.username || url.password)
      return reject(
        Error("Use the Authorization tab instead of credentials in the URL."),
      );
    if (
      !["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].includes(
        data.method,
      )
    )
      return reject(Error("Unsupported method."));
    const headers = {};
    for (const [k, v] of Object.entries(data.headers || {})) {
      if (
        ![
          "host",
          "content-length",
          "transfer-encoding",
          "connection",
          "upgrade",
          "proxy-authorization",
          "proxy-connection",
          "accept-encoding",
        ].includes(k.toLowerCase())
      )
        headers[k] = String(v);
    }
    headers["Accept-Encoding"] = "identity";
    const body =
      typeof data.body === "string" && !["GET", "HEAD"].includes(data.method)
        ? Buffer.from(data.body)
        : null;
    if (body) headers["Content-Length"] = body.length;
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(url, { method: data.method, headers }, (up) => {
      const chunks = [];
      let size = 0;
      up.on("data", (chunk) => {
        size += chunk.length;
        if (size > MAX) {
          up.destroy(Error("Response exceeds 10 MB"));
          return;
        }
        chunks.push(chunk);
      });
      up.on("error", reject);
      up.on("end", () => {
        const bytes = Buffer.concat(chunks);
        const type = String(up.headers["content-type"] || "");
        const binary = Boolean(
          type &&
          !/text\/|json|xml|javascript|form-urlencoded|svg|yaml|csv/i.test(
            type,
          ),
        );
        resolve({
          status: up.statusCode,
          statusText: up.statusMessage,
          time: Math.round(performance.now() - start),
          size,
          headers: up.rawHeaders.reduce(
            (acc, v, i, a) => (i % 2 === 0 ? [...acc, [v, a[i + 1]]] : acc),
            [],
          ),
          body: binary ? bytes.toString("base64") : bytes.toString("utf8"),
          binary,
          contentType: type,
        });
      });
    });
    const timer = setTimeout(
      () => req.destroy(Error("Request timed out after 30 seconds.")),
      30000,
    );
    req.on("close", () => clearTimeout(timer));
    req.on("error", reject);
    req.end(body || undefined);
  });
}
const server = http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  if (req.headers.host !== address + ":" + server.address().port)
    return json(res, 403, { error: "Use the local app address." });
  try {
    if (req.url === "/api/request" && req.method === "POST") {
      if (
        req.headers.origin !== "http://" + req.headers.host ||
        req.headers["x-http404-token"] !== token
      )
        return json(res, 403, { error: "Unauthorized local request." });
      const data = await readJson(req);
      return json(res, 200, await forward(data));
    }
    if (req.url === "/api/session" && req.method === "GET") {
      if (
        req.headers["sec-fetch-site"] &&
        req.headers["sec-fetch-site"] !== "same-origin"
      )
        return json(res, 403, { error: "Forbidden" });
      return json(res, 200, { token });
    }
    if (req.method === "GET" && mime[req.url]) {
      const content = await fs.readFile(
        path.join(
          root,
          "web",
          req.url === "/" ? "index.html" : req.url.slice(1),
        ),
      );
      res.writeHead(200, {
        "Content-Type": mime[req.url],
        "Cache-Control": "no-store",
      });
      return res.end(
        req.url === "/"
          ? content
              .toString()
              .replace('data-mode="web"', 'data-mode="desktop"')
              .replace("Browser · CORS applies", "Local server")
          : content,
      );
    }
    json(res, 404, { error: "Not found" });
  } catch (e) {
    if (!res.headersSent)
      json(res, 400, { error: e.message || "Request failed" });
  }
});
server.on("error", (e) => {
  console.error(
    e.code === "EADDRINUSE"
      ? "Port already in use. Try PORT=4041 node server.mjs"
      : e.message,
  );
  process.exit(1);
});
server.listen(port, address, () => {
  const url = "http://" + address + ":" + server.address().port;
  console.log("HTTP404 is running at " + url + "\nPress Ctrl+C to stop.");
  if (process.argv.includes("--open")) {
    const cmd =
      process.platform === "darwin"
        ? "open"
        : process.platform === "win32"
          ? "explorer"
          : "xdg-open";
    const child = spawn(cmd, [url], { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  }
});

// The Mac controller owns the write end. Exit even if it quits unexpectedly.
if (process.argv.includes("--controller")) {
  process.stdin.on("end", () => process.exit(0));
  process.stdin.resume();
}
