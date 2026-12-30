#!/usr/bin/env python3
"""Turn compiler diagnostics into GitHub annotations and a readable step summary."""
from __future__ import annotations
import argparse
import json
import os
import pathlib
import re

PATTERN = re.compile(r"^(.*?):(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.*)$")
LINKER_PATTERN = re.compile(r"^(?:wasm-ld|ld\.lld|clang):\s*(error|warning):\s*(.*)$")


def command_escape(value: str) -> str:
    return value.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A").replace(":", "%3A").replace(",", "%2C")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--build-dir", required=True)
    parser.add_argument("--language", choices=("c", "cpp"), required=True)
    parser.add_argument("--log-file")
    args = parser.parse_args()
    build_dir = pathlib.Path(args.build_dir)
    diagnostic_file = build_dir / "diagnostics.json"
    log_file = pathlib.Path(args.log_file) if args.log_file else build_dir / "build.log"
    payload = None
    if diagnostic_file.is_file():
        try:
            payload = json.loads(diagnostic_file.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            payload = None
    if not isinstance(payload, dict):
        entries = []
        if log_file.is_file():
            for line in log_file.read_text(encoding="utf-8", errors="replace").splitlines():
                match = PATTERN.match(line.strip())
                if match:
                    file_name, line_no, column, severity, message = match.groups()
                    entries.append({"severity": "error" if severity == "fatal error" else severity,
                                    "file": file_name, "line": int(line_no),
                                    "column": int(column), "message": message})
                else:
                    linker = LINKER_PATTERN.match(line.strip())
                    if linker:
                        severity, message = linker.groups()
                        entries.append({"severity": severity, "file": "", "line": 0,
                                        "column": 0, "message": message})
        payload = {"status": "failed" if entries else "unknown", "diagnostics": entries,
                   "errorCount": sum(x["severity"] == "error" for x in entries),
                   "warningCount": sum(x["severity"] == "warning" for x in entries)}
        diagnostic_file.parent.mkdir(parents=True, exist_ok=True)
        diagnostic_file.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    entries = payload.get("diagnostics", [])
    status = payload.get("status", "unknown")
    summary = [f"## AETHER MINE {args.language.upper()} Compiler Diagnostics", "",
               f"- Build status: **{status}**",
               f"- Errors: **{payload.get('errorCount', 0)}**",
               f"- Warnings: **{payload.get('warningCount', 0)}**"]
    if payload.get("message"):
        summary.append(f"- Details: {payload['message']}")
    progress_file = build_dir / "build-progress.json"
    if progress_file.is_file():
        try:
            progress_payload = json.loads(progress_file.read_text(encoding="utf-8"))
            events = progress_payload.get("events", []) if isinstance(progress_payload, dict) else []
        except (OSError, json.JSONDecodeError):
            events = []
        if events:
            last = events[-1]
            summary.append(
                f"- Last build stage: **{last.get('stage', 'unknown')} "
                f"({last.get('percent', 0)}%)** — {last.get('message', '')}"
            )
            summary.append("")
            summary.append("| Stage | Progress | Status |")
            summary.append("|---|---:|---|")
            for event in events:
                summary.append(
                    f"| {event.get('stage', 'unknown')} | {event.get('percent', 0)}% | "
                    f"{event.get('status', 'running')} |"
                )
    summary.append("")
    if entries:
        summary += ["| Severity | File | Line:Column | Message |", "|---|---|---:|---|"]
        for item in entries:
            file_name = str(item.get("file", ""))
            line_no = int(item.get("line", 0)); column = int(item.get("column", 0))
            severity = str(item.get("severity", "error"))
            message = str(item.get("message", "")).replace("|", "\\|")
            summary.append(f"| {severity} | `{file_name}` | {line_no}:{column} | {message} |")
            if severity in {"error", "warning"}:
                location = f" file={command_escape(file_name)},line={line_no},col={column}" if file_name else ""
                print(f"::{severity}{location}::{command_escape(str(item.get('message','')))}")
    else:
        summary.append("No structured compiler diagnostics were captured. See the build log artifact for validation or toolchain details.")
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as stream:
            stream.write("\n".join(summary) + "\n")
    print(f"[AETHER DIAGNOSTICS] {status}: {len(entries)} diagnostic(s)")


if __name__ == "__main__":
    main()
