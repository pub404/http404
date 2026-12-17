# HTTP404

[Try HTTP404](https://http404.pub404.com/) · [Portfolio](https://pub404.com/#open-source) · [MIT license](LICENSE)

A REST client for the browser and macOS. Open multiple requests, edit headers and parameters, send JSON or form data, inspect responses, and copy a request as cURL.

## Send a request

Choose a method, paste the endpoint, add any parameters, and click **Send**. The web app connects directly to the HTTPS endpoint. It omits browser cookies and blocks redirects. Browsers enforce CORS and restrict some headers. If the browser cannot access your API, try the local client. Always verify the destination before sending credentials. Copied cURL commands can include secrets.

## Save and reopen

1. Click **Save**, give the request a name and choose a unique passphrase with at least 12 characters. Use the same passphrase for subsequent saves. Reusing a name asks before replacing it.
2. Click **Saved**, unlock and select a name to fill a new request tab. Review the values and add credentials before sending.
3. Use **Delete** in the unlocked list to remove an entry. Deleting the last entry removes the encrypted collection.

Only the name, method, URL and query rows are saved. Keep secrets out of those fields. Common credential names are blocked, but detection is incomplete. Headers, authorization fields, bodies, responses and history stay out of the collection.

The browser stores one AES-256-GCM encrypted collection in local storage, using a fresh 96-bit IV per write. PBKDF2-SHA-256 derives the key from the passphrase with 600,000 iterations and a random 128-bit salt. The app does not persist the passphrase or key. Closing the dialog clears its session. The unlocked list closes after one minute. Open tabs and history remain visible until reload.

There is no account, sync or passphrase recovery. Clearing site data removes saved entries. Browser profiles, the hosted site and the local app have separate storage. Encryption at rest cannot protect an unlocked page from malicious extensions, compromised scripts or someone using your device.

Saved requests are scoped to a browser origin. If you used the [original Pages URL](https://http404-4y0.pages.dev/), open it in the same browser profile to access those entries. To move a request, re-enter its URL and parameters on the new site and save it there.

## Run locally

Install Node.js 18 or newer. No npm dependencies are required.

- **Mac app** — With Xcode Command Line Tools installed, run `./build.sh` once. Open **HTTP404.app** and click **Start** to launch Chrome. **Stop** or closing the controller shuts down the local server. Rebuild after source edits.
- **Other systems** — Run `node server.mjs --open`. Use Ctrl+C to stop.
- **Tests** — Run `node --test`.

The local Node server listens on 127.0.0.1:4040, checks the origin and a session token, and forwards requests from your computer. Keep it private. Do not expose it through a public tunnel.

## Code map

| Start here | Responsibility |
| --- | --- |
| `web/app.js` | Connects the editor, tabs, history and response views. Each tab owns its draft. |
| `web/draft.js`, `web/request.js`, `web/curl.js` | Create drafts, build HTTP requests and format shell commands. |
| `web/transport.js` | Selects browser or local networking. |
| `web/vault/` | Separates template fields, encryption, persistence and dialog controls. |
| `web/styles/` | Shared tokens in `base.css`, component styles and mobile overrides. |
| `server.mjs`, `server/` | Start the loopback server, validate local requests and forward them. |
| `mac/` | Launch AppKit, manage the window and control Node. |
| `tests/` | Exercise request construction, encrypted templates and local HTTP forwarding. |

Run `npm test` before submitting changes. The integration tests use temporary loopback ports.

For static hosting, deploy only `web/` to a dedicated HTTPS origin. Cloudflare Pages reads `web/_headers`. Configure equivalent headers if using another host.
