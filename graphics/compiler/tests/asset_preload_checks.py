#!/usr/bin/env python3
"""Static validation of CRAFT asset preload package metadata and files."""
from __future__ import annotations
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1] / "incoming"
MAX_TOTAL = 64 * 1024 * 1024
MAX_FILES = 512


def check(language: str) -> None:
    project = ROOT / ("c-game" if language == "c" else "cpp-game")
    cfg = json.loads((project / "project.json").read_text(encoding="utf-8"))
    preload = cfg.get("assetPreload")
    if not isinstance(preload, dict) or preload.get("enabled") is not True:
        raise SystemExit(f"[ASSET CHECK ERROR] {language}: assetPreload.enabled must be true")
    if preload.get("mountPoint") != "/assets":
        raise SystemExit(f"[ASSET CHECK ERROR] {language}: mountPoint must be /assets")
    assets_dir = project / cfg.get("assetsDir", "assets")
    if not assets_dir.is_dir():
        raise SystemExit(f"[ASSET CHECK ERROR] {language}: assets directory missing")
    files = sorted(p for p in assets_dir.rglob("*") if p.is_file())
    if len(files) > MAX_FILES:
        raise SystemExit(f"[ASSET CHECK ERROR] {language}: too many asset files")
    if any(p.is_symlink() for p in assets_dir.rglob("*")):
        raise SystemExit(f"[ASSET CHECK ERROR] {language}: symlink asset is forbidden")
    total = sum(p.stat().st_size for p in files)
    if total > MAX_TOTAL:
        raise SystemExit(f"[ASSET CHECK ERROR] {language}: asset package exceeds 64 MiB")
    for expected in ("checker.png", "aether-crystal.obj", "short-tone.wav"):
        if not (assets_dir / expected).is_file():
            raise SystemExit(f"[ASSET CHECK ERROR] {language}: expected sample asset missing: {expected}")
    print(f"[ASSET CHECK] PASS: {language} has {len(files)} assets ({total} bytes) preloaded at /assets")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args:
        for lang in args:
            if lang not in {"c", "cpp"}:
                raise SystemExit("usage: asset_preload_checks.py [c] [cpp]")
            check(lang)
    else:
        check("c"); check("cpp")
