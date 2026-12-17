import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { route } from "../server/router.mjs";

async function startServer(context, handler) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  context.after(() => server.close());
  return "http://127.0.0.1:" + server.address().port;
}

test("desktop serves UI assets only and protects forwarding", async (context) => {
  const origin = await startServer(context, route);
  assert.match(await (await fetch(origin)).text(), /data-mode="desktop"/);
  for (const asset of ["app.js", "vault/dialog.js", "styles/mobile.css"]) {
    assert.equal((await fetch(origin + "/" + asset)).status, 200);
  }
  for (const file of ["server.mjs", "package.json", "server/router.mjs"]) {
    assert.equal((await fetch(origin + "/" + file)).status, 404);
  }
  const rejected = await fetch(origin + "/api/request", { method: "POST", headers: { origin } });
  assert.equal(rejected.status, 403);
});

test("local POST preserves bytes and duplicate response headers", async (context) => {
  const origin = await startServer(context, route);
  const url = await startServer(context, (request, response) => {
    response.setHeader("Set-Cookie", ["first=1", "second=2"]);
    request.pipe(response);
  });
  const { token } = await (await fetch(origin + "/api/session")).json();
  const body = "message=café";
  const result = await fetch(origin + "/api/request", {
    method: "POST",
    headers: { origin, "X-HTTP404-Token": token },
    body: JSON.stringify({ url, method: "POST", body }),
  });
  const reply = await result.json();
  assert.equal(reply.body, body);
  assert.equal(reply.headers.filter(([name]) => name === "Set-Cookie").length, 2);
});
