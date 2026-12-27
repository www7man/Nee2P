# Nee2P 0.9.35 release verification and review handoff

The browser client and relay need independent review. This document describes implementation choices and functional tests. It makes no independent assurance claim.

## Authenticate and reproduce a client

Use a trusted workstation with Python 3, Git and authenticated GitHub CLI. Choose the exact published tag, including any `-rc.N` suffix for a candidate. Run from a clean checkout of [www7man/Nee2P](https://github.com/www7man/Nee2P). Check the commit against the reviewed revision through a trusted channel.

```bash
set -eu
repo=www7man/Nee2P
tag=v0.9.35
file=nee2p-0.9.35.zip
git fetch origin "refs/tags/$tag:refs/tags/$tag"
git switch --detach "$tag"
rev=$(git rev-parse HEAD)
gh release download "$tag" -R "$repo" --pattern "$file" --dir downloaded
gh attestation verify "downloaded/$file" -R "$repo" \
  --signer-workflow "$repo/.github/workflows/release.yml" \
  --source-ref "refs/tags/$tag" --source-digest "$rev"
python3 tools/release.py
cmp "downloaded/$file" "dist/$file"
```

The workflow uses [GitHub artifact attestations](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations) for the ZIP. This binds the archive digest to the repository, workflow and source revision. The ZIP stores the exact public client bytes in sorted order, including vendored dependencies, the service worker and a cache manifest. The workflow builds twice with normalized file metadata. Third-party bundles are checked as committed bytes. Rebuilding them from upstream source is outside this check.

To compare a live deployment with that release, run the following after the deployment.

```bash
python3 tools/release.py --verify "downloaded/$file" --live
```

To check the installation, open **Privacy → Download checksums** after the service worker finishes installation. Transfer only the exported text file to the verifier, then run this command with its actual path.

```bash
python3 tools/release.py --verify "downloaded/$file" --installed ~/Downloads/nee2p-0.9.35-cache.txt
```

The cache export covers public files in the current deployment's named cache. The root alias must equal `index.html`. The worker script is checked separately by `--live`. An untrusted running client could falsify its report. The checks do not attest a browser process, server, extensions or future updates. A newer release can explain a mismatch. Stop and confirm the version and source before trusting the client.

## Review scope

| Area | Evidence to review and expected behavior |
|---|---|
| Room entry | `crypto.js`, `http-client.js`, `server.js`. New Relay rooms issue 128-bit salts. Joining without usernames computes credentials serially for eight possible slots. Argon2id uses 19 MiB, two iterations, one lane, and separate domains for login and PIN. The room identifier remains visible. Credential material must stay out of logs. |
| Compatibility | A previous client can create or use a legacy room. Upgraded rooms reject legacy claims. The new client requires the salts endpoint and a new-format room. No silent fallback for the personal password. Test both devices on the same version. A relay restart removes rooms and FastNote entries from RAM. |
| Peer verification | Review the pairwise fingerprint display and local QR scan in `privacy.jsx` and `nee2p-screens.jsx`. Check matching values on separate devices and the reset on peer key change. A check applies to the current tab, slot and fingerprint. Recheck after a reload. A warning is advisory. It does not suspend sending. |
| Session lifecycle | Review hybrid key establishment, sender-key distribution, group membership, rejoin, delivery confirmations, message expiry, and recovery against the documented protocol. Confirm new participants only receive new messages. Keep testing isolated with disposable identities. |
| Metadata | Inspect the current client's encrypted attachment metadata, Bearer transport, optional push delivery, aggregated admin stats and ephemeral rate-limit identifiers. IPs, request timing, room identifiers, delivery events and ciphertext sizes can be visible to infrastructure. Include proxy, CDN, journal, crash and backup retention in the operator review. |
| Device controls | Verify the lock before room restore and after inactivity, including background wake on mobile. Check local wipe in multiple tabs and push subscription cleanup. A PIN protects the interface only. The browser stores the local verifier and the device key. Wiping does not recall remote messages or downloaded files. |
| Release boundary | Verify provenance and byte equality. Check the public cache list against installed resources, review vendored components and document any untested platform or assumptions. |

The [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) informs the Argon2id parameters. Follow [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) when handling diagnostics.

## Repeat the functional checks

Use the isolated browser harness described in [README.md](README.md#local-browser-tests) and the Node suites in [CI](.github/workflows/ci.yml). The browser cases include lost delivery, recovery, private receipts, a timed message, PIN setup and reload, QR comparison, key replacement, local wipe and cache byte equality. Use clean browser profiles and disposable data. Confirm real camera input, idle timers and storage behavior on physical iOS and Android devices separately.

The reviewer should return a dated report naming the reviewed commit, environments, scope, limitations, decisions and outstanding remediation. Follow [SECURITY.md](SECURITY.md) for private reporting. Never include room codes, login credentials, raw production logs or real message data in the review package.
