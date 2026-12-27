"""Build a deterministic client ZIP or check an installation against a verified ZIP."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "package.json").read_text())["version"]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def manifest(files):
    return "".join(f"{digest(files[name])}  {name}\n" for name in sorted(files)).encode()


def build(destination):
    worker = (ROOT / "sw.js").read_text()
    if not (f"-{VERSION}'" in worker and f"'{VERSION}'" in (ROOT / "version.js").read_text()):
        raise SystemExit("Release version mismatch")
    block = worker.split("const PRECACHE_URLS = [", 1)[1].split("];", 1)[0]
    paths = re.findall(r"^\s*'\./([\w./-]*)',", block, flags=re.M)
    if not paths or paths[0] != "" or len(paths) != len(set(paths)) or len(paths) != block.count("'./"):
        raise SystemExit("Unrecognized precache format")
    if any(".." in n or n.startswith("/") for n in paths):
        raise SystemExit("Invalid client path")
    files = {name: (ROOT / name).read_bytes() for name in paths[1:]}
    files["CACHE.sha256"] = manifest(files)
    for name in ("sw.js", "LICENSE", "vendor/jsQR.LICENSE"):
        files[name] = (ROOT / name).read_bytes()
    destination.mkdir(parents=True, exist_ok=True)
    output = destination / f"nee2p-{VERSION}.zip"
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_STORED) as archive:
        for name in sorted(files):
            entry = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, files[name])
    print(digest(output.read_bytes()), output)


def verify(options):
    # The caller authenticates the ZIP using gh attestation verify first.
    with zipfile.ZipFile(options.verify) as archive:
        expected = archive.read("CACHE.sha256")
        assets = {name: archive.read(name) for name in archive.namelist()
                  if name not in ("sw.js", "LICENSE", "vendor/jsQR.LICENSE", "CACHE.sha256")}
        if manifest(assets) != expected:
            raise SystemExit("Manifest differs from archive")
        if options.installed:
            if options.installed.read_bytes() != expected:
                raise SystemExit("Installed cache differs from release")
            print("Installed cache matches", len(assets), "client files")
        if options.live:
            assets.update({"sw.js": archive.read("sw.js"), "": assets["index.html"]})
            for name, content in assets.items():
                url = "https://nee2p.com/" + name
                with urllib.request.urlopen(url, timeout=30) as response:
                    if response.geturl() != url or response.read(len(content)+1) != content:
                        raise SystemExit(f"Unexpected response at {url}")
            print("Public site matches", len(assets), "paths including / and sw.js")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path("dist"))
    parser.add_argument("--verify", type=Path, help="authenticated release ZIP")
    parser.add_argument("--installed", type=Path, help="cache manifest exported from Privacy")
    parser.add_argument("--live", action="store_true", help="compare public Nee2P files over HTTPS")
    args = parser.parse_args()
    if args.installed or args.live:
        if not args.verify:
            parser.error("--verify is required")
        verify(args)
    elif args.verify:
        parser.error("select --installed and/or --live")
    else:
        build(args.out)
