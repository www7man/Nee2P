# Nee2P — Post-Quantum Anonymous Messenger

> Account-free browser chat with client-side message encryption and an in-memory relay.
> 2–8 people · X25519 + ML-KEM-768 · RAM-only relay · self-hostable in one Node process.

[![Release](https://img.shields.io/github/v/release/www7man/Nee2P?color=7c5cff&label=release)](https://github.com/www7man/Nee2P/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%E2%89%A518-brightgreen)](#quick-start)
[![CI](https://github.com/www7man/Nee2P/actions/workflows/ci.yml/badge.svg)](https://github.com/www7man/Nee2P/actions/workflows/ci.yml)
[![Docker](https://img.shields.io/badge/docker-compose-blue?logo=docker)](#docker)
[![Live demo](https://img.shields.io/badge/demo-Nee2P.com-7c5cff)](https://Nee2P.com)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**🌐 Try it now: [Nee2P.com](https://Nee2P.com)**

### Self-host in 60 seconds

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/www7man/Nee2P)
[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new/template?template=https%3A%2F%2Fgithub.com%2Fwww7man%2FNee2P)
[![Run on Fly.io](https://img.shields.io/badge/Fly.io-flyctl%20launch-7c3aed?logo=hackthebox&logoColor=white)](DEPLOY.md#flyio)

Or run anywhere with Docker:

```bash
git clone https://github.com/www7man/Nee2P && cd Nee2P && docker compose up --build
# → http://127.0.0.1:8787
```

Full guide: [DEPLOY.md](DEPLOY.md) — covers Linux VPS + nginx + systemd, macOS + Caddy, CDN notes, and rollback.

<!-- TODO: record a 10-second GIF of: create session → share phrase → join → first message
     Save as docs/demo.gif and uncomment:
![Nee2P demo](docs/demo.gif)
-->

Sessions are identified by a secret phrase. Use a random phrase and share it over a separate trusted channel. See the [security model](#security-model).

---

## Features

- **2–8 participants** per session, configurable at creation time
- **Post-quantum crypto** — X25519 + ML-KEM-768 (FIPS 203) hybrid key exchange
- **Argon2id** KDF (t=3, m=64 MiB, p=1) for the chat base key. Relay sees the room identifier
- **AES-256-GCM** with a fresh 12-byte random IV per message
- **Safety Fingerprint** — compare 12 words or scan a QR for each pair in a separate trusted channel
- **Relay chat** — HTTP requests and an SSE stream. The server also accepts legacy WebSocket clients
- **WebRTC voice calls** — peer-to-peer, encrypted, no relay touches audio
- **PWA** — installable, works offline for cached assets, Web Push notifications
- **RAM-only relay** — no database, rooms vanish on TTL (1 h – 7 d, default 24 h)
- **No external CDN** — all vendor libraries vendored locally; works air-gapped

---

## Connection recovery

In Relay mode, use the circular arrow in the chat toolbar to reconnect without
reloading. Pending text and drafts live only in the open tab. The client retries
an incomplete key exchange at roughly 2, 5 and 10 seconds, then every 15 seconds.
Green requires a peer key and confirmation for the current sender key. Older
clients without confirmations are shown as unconfirmed. Compare fingerprints
separately to verify identity.

One tick means accepted for delivery, two mean the recipient client reported
successful decryption, and green means the bubble entered a visible chat.
Each receipt covers a single message. Group receipts require all recipients
at send time. These are client reports relayed as metadata. They do not prove
that a person read a message or downloaded an attachment.

The v2 event stream restores the participant list, per-message receipts and
unconfirmed ciphertext from the current room epoch. Recovery is limited to the
live relay's RAM history (1,000 messages or 4 MiB per room, whichever comes
first). Closing a tab, changing membership or restarting the relay may make
messages unavailable. Direct has no relay history.

## How it compares

|                            |  Nee2P  | Session | SimpleX | Briar |
|----------------------------|:-------:|:-------:|:-------:|:-----:|
| No accounts / phone number |   ✅    |   ✅    |   ✅    |  ✅   |
| No database on the server  |   ✅    |   ❌    |   ❌    |  n/a  |
| Post-quantum crypto        |   ✅    |   ❌    |   ✅    |  ❌   |
| Self-host in one process   |   ✅    |   ❌    |   ⚠️    |  ❌   |
| Runs in any browser        |   ✅    |   ❌    |   ❌    |  ❌   |
| Group size                 |  2–8    |  100+   |   50+   | small |
| Server source code size    | ~1500 LOC |  large |  large  |  n/a  |

---

## Crypto stack

```
room identifier in Relay mode
  └─ Argon2id(t=3, m=65536, p=1, salt=hush.v3.argon2id:<room-id>) → ikm
       └─ HKDF-SHA-256 → base_key

per-session ECDH:
  X25519 keypair  ──┐
  ML-KEM-768      ──┴─ HKDF-SHA-256(X25519_shared || mlkem_shared || base_key) → session_key

messages:
  AES-256-GCM(sender_key, iv=crypto.getRandomValues(12 bytes))
  relay receives ciphertext, IV and routing metadata
```

Group sessions use a sender-keys protocol: each participant derives a pairwise HKDF key with every other member and distributes their sender key encrypted to each pair.

---

## Local development

```bash
git clone https://github.com/www7man/Nee2P
cd Nee2P
npm ci
HOST=127.0.0.1 npm start
# → http://127.0.0.1:8787
```

Open the URL in two browser profiles on this computer. Create a session on one, share the phrase, join from the other.

For production self-host see [Self-host in 60 seconds](#self-host-in-60-seconds) above or [DEPLOY.md](DEPLOY.md) for the full guide.

### Environment variables

See [.env.example](.env.example) for the full reference.

| Variable      | Default      | Description                                   |
|---------------|--------------|-----------------------------------------------|
| `PORT`        | `8787`       | Port the relay listens on                     |
| `HOST`        | `0.0.0.0`    | Set `127.0.0.1` for local-only use |
| `ADMIN_KEY`   | unset        | Admin API disabled by default |
| `ADMIN_ROOM_DETAILS` | unset | Set to `1` to include room details in authenticated stats |

The relay reads Web Push VAPID keys from `~/.nee2p-vapid.json` and generates them if missing. Notifications are optional.

### Local browser tests

With Chrome installed and `npm ci` complete, run the following from the repository root.

```bash
driver=$(mktemp -d)
npm install --prefix "$driver" --ignore-scripts --no-audit --no-fund playwright-core@1.51.1
NODE_PATH="$driver/node_modules" node tools/smoke-browser.cjs
```

This starts a separate loopback relay with a temporary home directory and isolated profiles. The test replaces public tracker signalling and disables external ICE servers. The five `tools/smoke-*.js` checks run separately as shown in [.github/workflows/ci.yml](.github/workflows/ci.yml).

---

## Self-hosting

[DEPLOY.md](DEPLOY.md) covers four paths in detail:

- **One-click cloud** — Render, Fly.io, Railway (configs in repo: `render.yaml`, `fly.toml`, `railway.json`)
- **Docker** — `docker compose up -d --build` behind any reverse proxy
- **Linux VPS** — nginx + systemd + Let's Encrypt (the classic stack)
- **macOS** — Caddy + launchd (for relays running at home)

All paths end up at the same `~50 MB` Node process listening on one port. The relay has no database, so updates and rollbacks are stateless.

---

## Server API

The relay buffers encrypted messages and files in RAM, subject to room lifetime and size limits.

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/ws?room=<hex32>` | WebSocket upgrade for legacy clients |
| `PUT`  | `/r/slot-salts` | Request random salts for the login credentials |
| `PUT`  | `/r/claim` | Claim a slot in a room |
| `PUT`  | `/r/send`  | Send an encrypted message |
| `GET`  | `/r/poll`  | Long-poll for new messages |
| `GET`  | `/r/stream`| SSE stream for new messages |
| `PUT`  | `/r/peek`  | Read-only probe: returns `{exists, groupMax, claimed, online}` without claiming a slot |

---

## Project structure

```
index.html          — shell, loads vendor libs + JSX app
shell.css           — responsive layout and focus styles
nee2p-app.jsx       — root React component, state machine
nee2p-screens.jsx   — screen components (Welcome, Created, Join, Chat, …)
nee2p-ui.jsx        — design system (GlassButton, palette, icons, …)
server.js           — Node.js relay backend (~1500 lines, no framework)
crypto.js           — all crypto primitives (Argon2id, X25519, ML-KEM, AES-GCM)
http-client.js      — HTTP requests, SSE and room lookup
ws-client.js        — WebSocket transport
webrtc.js           — WebRTC peer-to-peer audio calls
persistence.js      — IndexedDB session persistence
push.js             — Web Push subscription handling
sw.js               — Service worker with a versioned cache of public assets
manifest.json       — PWA manifest
trust.html          — Transparency page: how to verify we have no backdoors
admin.html          — Admin dashboard (rooms, sessions, blobs, uptime)
vendor/             — Vendored libs (React, Babel, Argon2, ML-KEM, noble-ed25519, BIP-39)
tools/              — Dev utilities (icon generator, wire-format smoke test)
```

---

## Security model

**Relay.** The client sends a room identifier (MD5 of the normalized phrase), slot credentials in hashed form, public keys and encrypted payloads. The relay can observe IP addresses, message timing, receipt events and ciphertext lengths. The current client encrypts filenames, types, durations and declared sizes with the message. A short phrase can be guessed from its identifier. Use a generated phrase and compare safety fingerprints over a separate trusted channel. A compromised host could serve a modified client.

**Personal password.** The current Relay client derives a separate Argon2id credential per slot with a 16-byte random salt and room context (19 MiB, two passes, one lane). The relay receives password-equivalent credentials. Always use TLS. Upgrade both participants before starting a new room. Legacy rooms use the previous login format and cannot mix with the new format.

**Privacy.** Open the padlock on the home screen or Session security in a chat. Configure a local PIN, idle timeout, window cover, read receipts and typing. With receipts off, new disappearing messages start counting down at delivery. Clearing local data removes saved logins and preferences. The PIN only locks the interface. See [release verification and independent review](REVIEW.md) for scope and limitations.

**Keys and history.** This client requires X25519 and ML-KEM-768 before claiming a slot. Each participant wraps a fresh sender key for the current participants. A new join or a fresh key exchange can make earlier messages and files unavailable. Text queued before pairing lives in the open tab only. Remembering a room stores encrypted login data in the browser. Anyone with access to this profile may be able to reopen it.

**Optional connections.** Direct is experimental and works between two peers. It uses external WebTorrent trackers for discovery and WebRTC for transport. Direct, calls and network diagnostics can disclose your IP address. Push notifications use your browser's push service. The public shell can start offline after installation. New relay conversations still need a connection.

See [trust.html](trust.html) for a user-facing explanation with step-by-step self-verification instructions, and [SECURITY.md](SECURITY.md) for the disclosure policy.

---

## Contributing

PRs welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for the dev loop, code style, and good-first-issue ideas. Crypto / wire-format changes have a higher bar; everything else is fair game.

---

## See also

- [`lite/`](lite/README.md) — **Nee2P Lite**: single-HTML P2P alternative with zero Nee2P-controlled servers.
  Uses federated WebTorrent trackers for discovery, then WebRTC peer-to-peer.
  Different tradeoffs (no async delivery, no push, 2-party only) — see
  [comparison table](lite/README.md#что-это-и-чем-отличается-от-основного-nee2p).

---

## License

[MIT](LICENSE) — © 2025 Nee2P. contributors
