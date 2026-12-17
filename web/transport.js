async function runRequest(payload) {
  if (document.documentElement.dataset.mode === "desktop") {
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
  if (new URL(payload.url).protocol !== "https:")
    throw Error("Use HTTPS on the web. For local HTTP, use the desktop app.");
  const start = performance.now();
  const { method, headers, body } = payload;
  const r = await fetch(payload.url, {
    method,
    headers,
    body,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  }).catch(() => {
    throw Error(
      "Request failed. Check the URL, network, redirects and CORS policy. Use the desktop client for APIs that block browser requests.",
    );
  });
  const chunks = [];
  let size = 0;
  if (r.body) {
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 10485760) {
        await reader.cancel();
        throw Error("Response exceeds 10 MB.");
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
  const contentType = r.headers.get("content-type") || "";
  const binary = Boolean(
    contentType &&
    !/text|json|xml|javascript|form-urlencoded|svg|yaml|csv/i.test(contentType),
  );
  let output = "";
  if (binary) {
    for (let i = 0; i < size; i += 24576)
      output += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)));
  } else output = new TextDecoder().decode(bytes);
  return {
    status: r.status,
    statusText: r.statusText,
    time: Math.round(performance.now() - start),
    size,
    headers: [...r.headers],
    body: output,
    binary,
    contentType,
  };
}
