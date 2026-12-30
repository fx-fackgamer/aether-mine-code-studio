#!/usr/bin/env python3
"""Validate the deliverable WebAssembly package before uploading CI artifacts."""
from __future__ import annotations
import argparse
import hashlib
import json
import pathlib

def fail(message: str) -> None:
    raise SystemExit("[CRAFT ARTIFACT ERROR] " + message)

def sha256(path: pathlib.Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--build-dir", required=True)
    parser.add_argument("--language", choices=("c", "cpp"), required=True)
    args = parser.parse_args()
    root = pathlib.Path(args.build_dir)
    required = ("game.js", "game.wasm", "index.html", "game-runtime.js",
                "game-runtime.css", "build-manifest.json", "asset-manifest.json")
    missing = [name for name in required if not (root / name).is_file() or (root / name).stat().st_size == 0]
    if missing:
        fail("Required runtime/build file(s) missing or empty: " + ", ".join(missing))
    wasm = root / "game.wasm"
    if wasm.read_bytes()[:4] != b"\x00asm":
        fail("game.wasm has an invalid WebAssembly magic header")
    try:
        build = json.loads((root / "build-manifest.json").read_text(encoding="utf-8"))
        assets = json.loads((root / "asset-manifest.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        fail("Build/asset manifest is invalid: " + str(exc))
    if build.get("language") != args.language:
        fail("Build manifest language does not match the workflow")
    artifact_map = {item.get("name"): item for item in build.get("artifacts", []) if isinstance(item, dict)}
    for name in ("game.js", "game.wasm"):
        entry = artifact_map.get(name)
        if not entry or entry.get("sizeBytes") != (root / name).stat().st_size or entry.get("sha256") != sha256(root / name):
            fail("Artifact manifest size/hash mismatch: " + name)
    preload = build.get("assetPreload", {})
    files = assets.get("files", [])
    if not isinstance(files, list):
        fail("Asset manifest files must be an array")
    if bool(preload.get("enabled")) != bool(assets.get("preloaded")):
        fail("Build and asset manifests disagree about preload status")
    if int(preload.get("fileCount", -1)) != len(files):
        fail("Build and asset manifest asset counts differ")
    if files:
        data = root / "game.data"
        if not data.is_file() or data.stat().st_size == 0:
            fail("Preloaded assets exist but game.data is missing")
        entry = artifact_map.get("game.data")
        if not entry or entry.get("sizeBytes") != data.stat().st_size or entry.get("sha256") != sha256(data):
            fail("Artifact manifest size/hash mismatch: game.data")
    print(f"[CRAFT ARTIFACT] PASS: {args.language.upper()} package verified; {len(files)} preloaded asset(s).")

if __name__ == "__main__":
    main()
