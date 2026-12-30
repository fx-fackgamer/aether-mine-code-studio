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
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MAX_FILES = 128
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_ASSET_BYTES = 64 * 1024 * 1024


def fail(message: str) -> None:
    print(f"[AETHER GRAPHICS ERROR] {message}", file=sys.stderr)
    raise SystemExit(2)


def run(cmd, cwd=None):
    print("+", " ".join(map(str, cmd)), flush=True)
    subprocess.run(list(map(str, cmd)), cwd=cwd, check=True)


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
        if sum(item.stat().st_size for item, _ in asset_files) > MAX_ASSET_BYTES:
            fail("Assets exceed 64 MiB limit")

    out = Path(args.out).resolve()
    if out == project or project in out.parents or out in project.parents:
        fail("Output directory must not overwrite the source project or one of its parent directories")
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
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
    if asset_files:
        link += ["--preload-file", f"{assets_path}@/assets"]
    print("[AETHER GRAPHICS] Linking WebAssembly game...", flush=True)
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
        "artifacts": artifacts,
        "assets": asset_records,
    }
    (out / "build-manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    (out / "build.log").write_text(
        "Build completed. See CI log for compiler diagnostics.\n", encoding="utf-8"
    )
    print(
        f"[AETHER GRAPHICS] SUCCESS: {len(source_paths)} translation unit(s), "
        f"{len(asset_files)} asset(s)"
    )
    print(f"[AETHER GRAPHICS] Output: {out}")


if __name__ == "__main__":
    main()
