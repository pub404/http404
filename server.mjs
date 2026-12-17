import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { route } from "./server/router.mjs";

const server = createServer(route);
const port = Number(process.env.PORT || 4040);
const address = "127.0.0.1";

function openBrowser(url) {
  const command = { darwin: "open", win32: "explorer" }[process.platform] ?? "xdg-open";
  const browser = spawn(command, [url], { stdio: "ignore", detached: true });
  browser.on("error", () => console.warn("Open " + url + " in your browser."));
  browser.unref();
}

server.on("error", (error) => {
  const busy = error.code === "EADDRINUSE";
  console.error(busy ? "Port already in use. Try PORT=4041 node server.mjs" : error.message);
  process.exit(1);
});

server.listen(port, address, () => {
  const url = "http://" + address + ":" + server.address().port;
  if (process.argv.includes("--controller")) {
    // The controller owns stdin. Losing that pipe also stops an orphaned server.
    console.log("READY " + url);
    process.stdin.on("end", () => process.exit(0));
    process.stdin.resume();
    return;
  }
  console.log("HTTP404 is running at " + url + "\nPress Ctrl+C to stop.");
  if (process.argv.includes("--open")) openBrowser(url);
});
