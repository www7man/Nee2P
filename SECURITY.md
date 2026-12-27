# Security Policy

Nee2P is a cryptographic messenger — security bugs are taken seriously.

## Reporting a vulnerability

**Do not file public GitHub issues for security vulnerabilities.**

Report privately via one of:

- **GitHub Security Advisories** (preferred): https://github.com/www7man/Nee2P/security/advisories/new
- **Email:** security@nee2p.com

Please include:

- Affected version or commit hash (`git rev-parse HEAD`)
- Reproduction steps or a proof-of-concept
- Impact assessment (what an attacker can learn or do)
- Your name/handle for credit, or note if you prefer anonymity

We aim to acknowledge reports within **72 hours** and ship fixes for
critical issues within **14 days**.

## Scope

In scope:

- Cryptographic flaws — key exchange, KDF parameters, AEAD usage,
  wire-format authentication
- Server-side leaks — logs, error messages, or memory dumps exposing
  plaintext, keys, or phrase material
- Authentication / session-claim races, slot hijacking
- Web client — XSS, prototype pollution, Service Worker cache poisoning
- PWA escalation paths, unsafe `postMessage` handlers

Out of scope:

- DoS via raw volume (RAM-only relay has documented per-room caps)
- Self-XSS requiring user to paste code into DevTools
- Issues in third-party services (Tor, VPN, the user's browser)
- Vulnerabilities in `node_modules` already covered by `npm audit`
  (please open an issue, not an advisory, for those)

## Disclosure policy

We follow coordinated disclosure. A fix lands first, then a public
advisory is published within **7 days** of the patched release.
Reporters are credited unless they request otherwise.

## Supported versions

| Version | Supported |
|---------|-----------|
| `main`  | ✅ Yes    |
| Tagged releases | ✅ For 90 days after the next minor release |

## Production deployment requirements

Manage secrets outside the checkout. Never log admin headers, login credentials or request URLs. Check proxy, CDN, journal and backup retention separately.

| Variable | Required | Description |
|----------|----------|-------------|
| `ADMIN_KEY` | No | Leave empty to disable administration. Supply an explicit unique secret to enable it. Legacy placeholder keys and `ADMIN_KEY_AUTOGEN` are ignored. |
| `ADMIN_ROOM_DETAILS` | No | Authenticated statistics omit room details unless set to `1`. |
| `PORT` | No | Listening port (default `8787`) |
| `HOST` | No | Bind address (default `0.0.0.0`) |

Generate a strong key:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Threat model — quick reference

- The relay handles credential material, routing, public keys, ciphertext, receipt events and timing. Treat access to these as sensitive. Room data lives in process memory. Infrastructure and crash logs have independent retention.
- The host delivers executable client code. Verify the release from a trusted device. A malicious client or compromised browser can access plaintext and saved logins.
- Use a random room phrase and a unique personal password. The relay sees the room identifier. Compare each pair's fingerprint through a trusted second channel and repeat after key changes.
- Network intermediaries can observe endpoints, sizes and timing. TLS terminators see requests. WebRTC may reveal an IP address to peers.

[Release verification and independent review handoff](REVIEW.md) describes reproducibility, test scope and open review items.

See [README.md](README.md#security-model) and [trust.html](trust.html)
for a longer treatment.
