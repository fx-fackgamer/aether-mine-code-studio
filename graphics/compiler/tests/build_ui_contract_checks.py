#!/usr/bin/env python3
"""Static contract checks for CRAFT compiler diagnostics, progress, and cancellation UI."""
from __future__ import annotations

import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[3]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("[CRAFT UI CHECK ERROR] " + message)
    print("[CRAFT UI CHECK] PASS: " + message)


def main() -> None:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    worker = (ROOT / "craft-build.worker.js").read_text(encoding="utf-8")
    driver = (ROOT / "graphics/compiler/build.py").read_text(encoding="utf-8")
    reporter = (ROOT / "graphics/compiler/tests/diagnostics_report.py").read_text(encoding="utf-8")
    for prefix in ("c", "cpp"):
        require(f'id="{prefix}BuildProgress"' in html, f"{prefix.upper()} progress panel exists")
        require(f'id="{prefix}BuildBar"' in html, f"{prefix.upper()} progress bar exists")
        require(f'id="{prefix}Diagnostics"' in html, f"{prefix.upper()} diagnostics panel exists")
        require(f'id="{prefix}StopBtn" type="button" disabled>■ Cancel Build</button>' in html,
                f"{prefix.upper()} Cancel Build control exists")
    require("function craftSetBuildProgress" in html, "progress UI updater exists")
    require("function craftRenderDiagnostics" in html, "structured diagnostic renderer exists")
    require("diagnostics: result.diagnostics" in worker, "worker returns structured compile diagnostics")
    require('"compiling"' in worker and '"linking"' in worker,
            "worker reports compile and link progress stages")
    require('data.type === "CANCEL"' in worker, "worker cancellation message is supported")
    require('"build-progress.json"' in driver, "Emscripten progress history is persisted")
    require("Last build stage" in reporter, "GitHub summary includes build progress history")
    require("cancel-in-progress: true" in
            (ROOT / ".github/workflows/craft-c-game-build.yml").read_text(encoding="utf-8"),
            "C workflow cancels superseded builds")
    require("cancel-in-progress: true" in
            (ROOT / ".github/workflows/craft-cpp-game-build.yml").read_text(encoding="utf-8"),
            "C++ workflow cancels superseded builds")


if __name__ == "__main__":
    main()
