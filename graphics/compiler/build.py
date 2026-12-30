#!/usr/bin/env python3
"""AETHER MINE Graphics Compiler V1 — CI-side Emscripten build driver."""
from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import os
import re
import shutil
import shlex
import signal
import subprocess
import sys
from pathlib import Path
from queue import Empty, Queue
from threading import Thread

ROOT = Path(__file__).resolve().parents[2]
MAX_FILES = 128
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_ASSET_BYTES = 64 * 1024 * 1024
MAX_ASSET_FILES = 512
ACTIVE_PROCESS = None
ACTIVE_OUTPUT = None
CANCEL_REQUESTED = False
DIAGNOSTICS = []
PROGRESS_EVENTS = []


class BuildCancelled(Exception):
    pass


def progress(stage: str, percent: int, message: str, status: str = "running") -> None:
    event = {
        "event": "build_progress", "stage": stage,
        "percent": max(0, min(100, int(percent))),
        "message": message, "status": status,
    }
    PROGRESS_EVENTS.append(event)
    if ACTIVE_OUTPUT is not None:
        try:
            ACTIVE_OUTPUT.mkdir(parents=True, exist_ok=True)
            (ACTIVE_OUTPUT / "build-progress.json").write_text(
                json.dumps({"schemaVersion": 1, "events": PROGRESS_EVENTS},
                           indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
        except OSError:
            pass
    print("@@AETHER_PROGRESS@@" + json.dumps(event, ensure_ascii=False), flush=True)


def record_diagnostic(line: str) -> None:
    match = re.match(r"^(.*?):(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.*)$", line.strip())
    if match:
        file_name, line_no, column, severity, message = match.groups()
    else:
        linker = re.match(r"^(?:wasm-ld|ld\.lld|clang):\s*(error|warning):\s*(.*)$", line.strip())
        if not linker:
            return
        severity, message = linker.groups()
        file_name, line_no, column = "", "0", "0"
    DIAGNOSTICS.append({
        "severity": "error" if severity in {"fatal error", "error"} else severity,
        "file": file_name, "line": int(line_no), "column": int(column),
        "message": message,
    })


def write_diagnostics(status: str, message: str = "") -> None:
    if ACTIVE_OUTPUT is None:
        return
    ACTIVE_OUTPUT.mkdir(parents=True, exist_ok=True)
    payload = {
        "schemaVersion": 1, "status": status, "message": message,
        "errorCount": sum(d["severity"] == "error" for d in DIAGNOSTICS),
        "warningCount": sum(d["severity"] == "warning" for d in DIAGNOSTICS),
        "diagnostics": DIAGNOSTICS,
    }
    (ACTIVE_OUTPUT / "diagnostics.json").write_text(
        json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )


def handle_cancel(signum, frame) -> None:
    global CANCEL_REQUESTED
    CANCEL_REQUESTED = True
    print("[AETHER GRAPHICS] Cancellation requested; stopping active compiler...", flush=True)
    if ACTIVE_PROCESS is not None and ACTIVE_PROCESS.poll() is None:
        try:
            if os.name == "posix":
                os.killpg(ACTIVE_PROCESS.pid, signal.SIGTERM)
            else:
                ACTIVE_PROCESS.terminate()
        except ProcessLookupError:
            pass


def fail(message: str) -> None:
    print(f"[AETHER GRAPHICS ERROR] {message}", file=sys.stderr)
    raise SystemExit(2)


def run(cmd, cwd=None):
    global ACTIVE_PROCESS
    if CANCEL_REQUESTED:
        raise BuildCancelled("Build cancelled before command start")
    printable = " ".join(map(str, cmd))
    print("+", printable, flush=True)
    ACTIVE_PROCESS = subprocess.Popen(
        list(map(str, cmd)), cwd=cwd, stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace",
        bufsize=1, start_new_session=(os.name == "posix"),
    )
    assert ACTIVE_PROCESS.stdout is not None
    output_queue = Queue()

    def collect_output():
        try:
            for output_line in ACTIVE_PROCESS.stdout:
                output_queue.put(output_line)
        finally:
            output_queue.put(None)

    reader = Thread(target=collect_output, daemon=True)
    reader.start()
    stream_finished = False
    try:
        while not stream_finished:
            if CANCEL_REQUESTED and ACTIVE_PROCESS.poll() is None:
                handle_cancel(signal.SIGTERM, None)
            try:
                output_line = output_queue.get(timeout=0.1)
            except Empty:
                continue
            if output_line is None:
                stream_finished = True
            else:
                print(output_line, end="", flush=True)
                record_diagnostic(output_line)
        code = ACTIVE_PROCESS.wait()
        reader.join(timeout=1)
    finally:
        ACTIVE_PROCESS = None
    if CANCEL_REQUESTED:
        raise BuildCancelled("Build cancelled by workflow signal")
    if code:
        raise subprocess.CalledProcessError(code, list(map(str, cmd)))


def safe_project_path(project: Path, value: str, must_exist=True) -> Path:
    if not isinstance(value, str) or not value or "\\" in value:
        fail(f"Invalid project path: {value!r}")
    candidate = (project / value).resolve()
    try:
        candidate.relative_to(project.resolve())
    except ValueError:
        fail(f"Path escapes project directory: {value}")
    if must_exist and not candidate.exists():
        fail(f"Project path does not exist: {value}")
    return candidate


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def validate_header_guard(header: Path) -> str:
    """Require a conventional include guard or #pragma once in project headers."""
    try:
        content = header.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        fail(f"Header is not valid UTF-8: {header.name}")
    if re.search(r"^\s*#\s*pragma\s+once\s*$", content, re.M):
        return "pragma-once"
    match = re.search(
        r"^\s*#\s*ifndef\s+([A-Za-z_][A-Za-z0-9_]*)\s*$"
        r"[\s\S]*?^\s*#\s*define\s+\1(?:\s|$)",
        content, re.M
    )
    if not match:
        fail(f"Header guard missing or invalid: {header.name}")
    return match.group(1)


def read_dependencies(depfile: Path, project: Path) -> list[str]:
    """Read Clang make-style dependency output and keep project-local headers."""
    if not depfile.is_file():
        fail(f"Compiler dependency file missing: {depfile.name}")
    raw = depfile.read_text(encoding="utf-8").replace("\\\n", " ")
    if ":" not in raw:
        fail(f"Invalid compiler dependency file: {depfile.name}")
    try:
        tokens = shlex.split(raw.split(":", 1)[1])
    except ValueError as exc:
        fail(f"Could not parse compiler dependencies: {exc}")
    found = set()
    for token in tokens:
        candidate = Path(token)
        candidate = (project / candidate).resolve() if not candidate.is_absolute() else candidate.resolve()
        try:
            relative = candidate.relative_to(project)
        except ValueError:
            continue
        if candidate.is_file() and candidate.suffix.lower() in {".h", ".hh", ".hpp", ".hxx"}:
            found.add(relative.as_posix())
    return sorted(found)


def find_raylib_library(raylib: Path) -> Path | None:
    candidates = [
        raylib / "src" / "libraylib.web.a",
        raylib / "src" / "libraylib.a",
        raylib / "build-web" / "libraylib.a",
    ]
    for candidate in candidates:
        if candidate.is_file() and candidate.stat().st_size:
            return candidate
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--project", required=True, help="Project directory containing project.json")
    parser.add_argument("--raylib", required=True, help="raylib source directory")
    parser.add_argument("--out", default="dist/graphics-build")
    parser.add_argument("--optimization", choices=("O0", "O1", "O2", "O3", "Os"), default="O2")
    args = parser.parse_args()

    project = Path(args.project).resolve()
    raylib = Path(args.raylib).resolve()
    if not project.is_dir():
        fail("Project directory not found")
    if not raylib.is_dir():
        fail("raylib source directory not found")

    config_file = project / "project.json"
    if not config_file.is_file():
        fail("project.json is required")
    try:
        cfg = json.loads(config_file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        fail(f"Invalid project.json: {exc}")
    if not isinstance(cfg, dict):
        fail("project.json must contain a JSON object")

    language = cfg.get("language")
    standard = cfg.get("standard")
    allowed = {"c": {"c11", "c17"}, "cpp": {"c++17", "c++20", "c++23"}}
    if language not in allowed or standard not in allowed[language]:
        fail("Unsupported language/standard combination")

    sources = cfg.get("sources")
    if not isinstance(sources, list) or not sources or len(sources) > MAX_FILES:
        fail(f"sources must contain 1..{MAX_FILES} source files")
    source_paths = []
    source_entries = []
    for source in sources:
        path = safe_project_path(project, source)
        if not path.is_file():
            fail(f"Source entry is not a regular file: {source}")
        expected_ext = {".c"} if language == "c" else {".cc", ".cpp", ".cxx"}
        if path.suffix.lower() not in expected_ext:
            fail(
                f"Source extension mismatch for {source}: language '{language}' "
                f"requires {', '.join(sorted(expected_ext))}"
            )
        source_paths.append(path)
        source_entries.append({"path": path.relative_to(project).as_posix(), "language": language})
    main_source = cfg.get("mainSource")
    if main_source is not None:
        main_path = safe_project_path(project, main_source)
        if not main_path.is_file() or main_path not in source_paths:
            fail("mainSource must identify one of the files listed in sources")
    if len(set(source_paths)) != len(source_paths):
        fail("Duplicate source file")
    for path in source_paths:
        if path.is_symlink():
            fail(f"Symlink source is not allowed: {path.name}")
        if path.stat().st_size > MAX_FILE_BYTES:
            fail(f"Source too large: {path.name}")

    defines = cfg.get("defines", [])
    if not isinstance(defines, list) or len(defines) > 64:
        fail("defines must be an array containing at most 64 entries")
    for define in defines:
        if not isinstance(define, str) or not __import__("re").fullmatch(
            r"[A-Za-z_][A-Za-z0-9_]*(=[A-Za-z0-9_.+-]+)?", define
        ):
            fail(f"Invalid preprocessor define: {define!r}")

    include_config = cfg.get("includeDirs", [])
    if not isinstance(include_config, list):
        fail("includeDirs must be an array")
    include_dirs = [safe_project_path(project, item) for item in include_config]
    if len(set(include_dirs)) != len(include_dirs):
        fail("Duplicate include directory")
    for directory in include_dirs:
        if not directory.is_dir():
            fail(f"Include path is not a directory: {directory}")
        for item in directory.rglob("*"):
            if item.is_symlink():
                fail("Symlinks are not allowed in include directories")

    header_paths = sorted({
        item for directory in include_dirs for item in directory.rglob("*")
        if item.is_file() and item.suffix.lower() in {".h", ".hh", ".hpp", ".hxx"}
    })
    if len(source_paths) + len(header_paths) > MAX_FILES:
        fail(f"Sources and headers exceed the {MAX_FILES}-file limit")
    header_guard_records = {}
    for header in header_paths:
        if header.stat().st_size > MAX_FILE_BYTES:
            fail(f"Header too large: {header.name}")
        header_guard_records[header.relative_to(project).as_posix()] = validate_header_guard(header)

    assets_dir = cfg.get("assetsDir", "assets")
    preload_cfg = cfg.get("assetPreload", {"enabled": True, "mountPoint": "/assets"})
    if not isinstance(preload_cfg, dict):
        fail("assetPreload must be an object with enabled and mountPoint fields")
    preload_enabled = preload_cfg.get("enabled", True)
    mount_point = preload_cfg.get("mountPoint", "/assets")
    if not isinstance(preload_enabled, bool):
        fail("assetPreload.enabled must be a boolean")
    if (not isinstance(mount_point, str) or not mount_point.startswith("/")
            or "\\" in mount_point or ".." in Path(mount_point).parts
            or mount_point != "/assets"):
        fail("assetPreload.mountPoint must be the supported virtual path '/assets'")
    assets_path = safe_project_path(project, assets_dir) if assets_dir else None
    asset_files = []
    if assets_path:
        if not assets_path.is_dir():
            fail("assetsDir must be a directory")
        for item in assets_path.rglob("*"):
            if item.is_symlink():
                fail("Symlinks are not allowed in assets")
            if item.is_file():
                relative = item.relative_to(assets_path).as_posix()
                if sum(part == ".." for part in Path(relative).parts):
                    fail("Invalid asset path")
                asset_files.append((item, relative))
        if len(asset_files) > MAX_ASSET_FILES:
            fail(f"Assets exceed the {MAX_ASSET_FILES}-file limit")
        if sum(item.stat().st_size for item, _ in asset_files) > MAX_ASSET_BYTES:
            fail("Assets exceed 64 MiB limit")
    if preload_enabled and asset_files and not assets_path:
        fail("Asset preloading is enabled but assetsDir is not configured")

    global ACTIVE_OUTPUT
    out = Path(args.out).resolve()
    if out == project or project in out.parents or out in project.parents:
        fail("Output directory must not overwrite the source project or one of its parent directories")
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    ACTIVE_OUTPUT = out
    write_diagnostics("running", "Build started")
    progress("validation", 5, "Project configuration validated")
    object_dir = out / "obj"
    object_dir.mkdir()

    raylib_library = find_raylib_library(raylib)
    if raylib_library is None:
        raylib_build = raylib / "build-web"
        run([
            "emcmake", "cmake", "-S", raylib, "-B", raylib_build,
            "-DPLATFORM=Web", "-DBUILD_EXAMPLES=OFF", "-DBUILD_SHARED_LIBS=OFF",
        ])
        run(["cmake", "--build", raylib_build, "--config", "Release", "-j2"])
        candidates = list(raylib_build.rglob("libraylib.a"))
        raylib_library = candidates[0] if candidates else None
    if raylib_library is None:
        fail("raylib Web static library was not found or produced")

    compiler = "emcc" if language == "c" else "em++"
    # The same C ABI backend is compiled into both C and C++ projects.
    # Project translation units remain language-specific; backend source is C.
    engine_sources = [
        ROOT / "graphics" / "engine" / "backend" / "raylib" / "am_raylib_backend.c"
    ]
    for engine_source in engine_sources:
        if not engine_source.is_file():
            fail(f"Required engine backend source missing: {engine_source}")

    compile_units = [(source, compiler) for source in source_paths]
    compile_units += [(source, "emcc") for source in engine_sources]
    objects = []
    compiled_units = []
    print(f"[AETHER GRAPHICS] Project source count: {len(source_paths)}; total compile units: {len(compile_units)}", flush=True)
    for index, (source, unit_compiler) in enumerate(compile_units):
        obj = object_dir / f"unit-{index}.o"
        depfile = object_dir / f"unit-{index}.d"
        print(
            f"[AETHER GRAPHICS] Compiling {index + 1}/{len(compile_units)}: "
            f"{source.relative_to(project) if source.is_relative_to(project) else source.name}",
            flush=True,
        )
        unit_standard = standard if source in source_paths else "c11"
        command = [
            unit_compiler, f"-std={unit_standard}", f"-{args.optimization}",
            "-Wall", "-Wextra", "-Wno-unused-parameter",
            "-I", raylib / "src",
            "-I", ROOT / "graphics" / "engine" / "include",
        ]
        for include_dir in include_dirs:
            command += ["-I", include_dir]
        for define in defines:
            command += ["-D", define]
        command += ["-MMD", "-MF", depfile, "-c", source, "-o", obj]
        progress("compile", 10 + int(65 * index / max(1, len(compile_units))),
                 f"Compiling {index + 1}/{len(compile_units)}: {source.name}")
        run(command, cwd=project)
        if not obj.is_file() or obj.stat().st_size == 0:
            fail(f"Compiler did not produce a valid object file for: {source.name}")
        objects.append(obj)
        compiled_units.append({
            "source": source.relative_to(project).as_posix() if source.is_relative_to(project) else str(source.relative_to(ROOT)),
            "compiler": unit_compiler,
            "standard": unit_standard,
            "object": obj.relative_to(out).as_posix(),
            "sourceSizeBytes": source.stat().st_size,
            "sourceSha256": sha256(source),
            "headerDependencies": read_dependencies(depfile, project),
        })

    link = [
        compiler, *objects, raylib_library, "-o", out / "game.js",
        "-sWASM=1",
        "-sMODULARIZE=1",
        "-sEXPORT_NAME=createAetherGame",
        "-sMIN_WEBGL_VERSION=2",
        "-sMAX_WEBGL_VERSION=2",
        "-sUSE_GLFW=3",
        "-sASYNCIFY",
        "-sALLOW_MEMORY_GROWTH=1",
        "-sFORCE_FILESYSTEM=1",
        "-sEXIT_RUNTIME=0",
        "-sEXPORTED_FUNCTIONS=['_main','_amRuntimePause','_amRuntimeResume']",
        "-sENVIRONMENT=web",
        "-sASSERTIONS=1",
        "-sEXPORTED_RUNTIME_METHODS=['ccall','cwrap']",
    ]
    if preload_enabled and asset_files:
        link += ["--preload-file", f"{assets_path}@{mount_point}"]
    print("[AETHER GRAPHICS] Linking WebAssembly game...", flush=True)
    progress("link", 82, "Linking WebAssembly and packaging preloaded assets")
    run(link, cwd=project)

    artifacts = []
    for name, role in (
        ("game.js", "loader"),
        ("game.wasm", "wasm"),
        ("game.data", "asset-data"),
    ):
        artifact = out / name
        if artifact.is_file():
            artifacts.append({
                "name": name,
                "role": role,
                "sizeBytes": artifact.stat().st_size,
                "sha256": sha256(artifact),
            })
    if not any(item["role"] == "loader" for item in artifacts):
        fail("Required game.js output missing")
    if not any(item["role"] == "wasm" for item in artifacts):
        fail("Required game.wasm output missing")

    asset_records = [
        {"path": relative, "sizeBytes": item.stat().st_size, "sha256": sha256(item)}
        for item, relative in asset_files
    ]
    raylib_version = os.getenv("RAYLIB_VERSION", "6.2")
    manifest = {
        "schemaVersion": 1,
        "projectId": str(cfg.get("projectId") or project.name)[:128],
        "buildId": os.getenv("GITHUB_RUN_ID", "local"),
        "target": "web-wasm",
        "language": language,
        "standard": standard,
        "toolchain": {
            "compiler": "emscripten",
            "version": subprocess.check_output(["emcc", "--version"], text=True).splitlines()[0],
            "raylibVersion": raylib_version,
            "engineApiVersion": "1.5-step4.2-lighting-transform-animation",
        },
        "createdAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "buildFlags": [
            f"-{args.optimization}", "-sWASM=1", "-sMIN_WEBGL_VERSION=2",
            "-sMAX_WEBGL_VERSION=2", "-sUSE_GLFW=3", "-sASYNCIFY",
            "-sALLOW_MEMORY_GROWTH=1", "-sMODULARIZE=1",
        ],
        "sourceFiles": source_entries,
        "headers": [
            {
                "path": relative,
                "includeGuard": guard,
                "sizeBytes": (project / relative).stat().st_size,
                "sha256": sha256(project / relative),
            }
            for relative, guard in sorted(header_guard_records.items())
        ],
        "headerLinking": {
            "dependencyTracking": "clang-mmd",
            "projectHeaderCount": len(header_guard_records),
            "resolvedProjectDependencies": sorted({
                dependency
                for unit in compiled_units
                for dependency in unit["headerDependencies"]
            }),
        },
        "compiledUnits": compiled_units,
        "compileSummary": {
            "projectSourceCount": len(source_paths),
            "totalTranslationUnits": len(compile_units),
            "linkedObjectCount": len(objects),
        },
        "assetPreload": {
            "enabled": bool(preload_enabled and asset_files),
            "strategy": "emscripten-preload-file" if preload_enabled and asset_files else "disabled-or-empty",
            "virtualMountPoint": mount_point if preload_enabled and asset_files else None,
            "fileCount": len(asset_records),
            "totalSizeBytes": sum(item["sizeBytes"] for item in asset_records),
        },
        "artifacts": artifacts,
        "assets": asset_records,
    }
    (out / "build-manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    (out / "asset-manifest.json").write_text(
        json.dumps({
            "schemaVersion": 1, "preloaded": bool(preload_enabled and asset_files),
            "virtualMountPoint": mount_point if preload_enabled and asset_files else None,
            "files": asset_records,
        }, indent=2) + "\n", encoding="utf-8"
    )
    (out / "build.log").write_text(
        "Build completed. See CI log for compiler diagnostics.\n", encoding="utf-8"
    )
    write_diagnostics("success", "Build completed successfully")
    progress("complete", 100, "Build completed successfully", "completed")
    print(
        f"[AETHER GRAPHICS] SUCCESS: {len(source_paths)} translation unit(s), "
        f"{len(asset_files)} asset(s)"
    )
    print(f"[AETHER GRAPHICS] Output: {out}")


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, handle_cancel)
    if hasattr(signal, "SIGINT"):
        signal.signal(signal.SIGINT, handle_cancel)
    try:
        main()
    except BuildCancelled as exc:
        write_diagnostics("cancelled", str(exc))
        progress("cancelled", 0, str(exc), "cancelled")
        raise SystemExit(130)
    except subprocess.CalledProcessError as exc:
        message = f"Compiler command failed with exit code {exc.returncode}"
        write_diagnostics("failed", message)
        progress("failed", 0, message, "failed")
        fail(message)
    except SystemExit as exc:
        if exc.code not in (0, None):
            write_diagnostics("failed", "Build validation or compiler step failed")
            progress("failed", 0, "Build failed", "failed")
        raise
