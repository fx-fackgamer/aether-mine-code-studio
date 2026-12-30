#!/usr/bin/env python3
"""Expected-failure compiler checks for CRAFT header and linker diagnostics."""
from __future__ import annotations

import argparse
import pathlib
import subprocess
import tempfile


def run(command, expected_success: bool, label: str) -> None:
    result = subprocess.run(
        command, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT
    )
    succeeded = result.returncode == 0
    if succeeded != expected_success:
        print(result.stdout)
        raise SystemExit(f"[HEADER CHECK ERROR] {label}: unexpected compiler result")
    status = "PASS" if not expected_success else "PASS"
    print(f"[HEADER CHECK] {status}: {label}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--language", choices=("c", "cpp"), required=True)
    args = parser.parse_args()

    compiler = "emcc" if args.language == "c" else "em++"
    extension = ".c" if args.language == "c" else ".cpp"

    with tempfile.TemporaryDirectory(prefix="aether-header-check-") as temp:
        root = pathlib.Path(temp)
        missing = root / f"missing{extension}"
        missing.write_text('#include "aether_header_that_does_not_exist.h"\nint main(void) { return 0; }\n')
        run([compiler, "-c", missing, "-o", root / "missing.o"], False, "missing-header detection")

        if args.language == "c":
            one = "int aether_duplicate_symbol(void) { return 1; }\n"
            two = "int aether_duplicate_symbol(void) { return 2; }\n"
            main_source = "int aether_duplicate_symbol(void); int main(void) { return aether_duplicate_symbol(); }\n"
        else:
            one = "int aether_duplicate_symbol() { return 1; }\n"
            two = "int aether_duplicate_symbol() { return 2; }\n"
            main_source = "int aether_duplicate_symbol(); int main() { return aether_duplicate_symbol(); }\n"

        files = []
        for name, content in (("one", one), ("two", two), ("main", main_source)):
            source = root / f"{name}{extension}"
            source.write_text(content)
            obj = root / f"{name}.o"
            run([compiler, "-c", source, "-o", obj], True, f"compile duplicate-definition fixture {name}")
            files.append(obj)
        run([compiler, *files, "-o", root / "duplicate-link.js"], False, "duplicate-definition link detection")


if __name__ == "__main__":
    main()
