#!/usr/bin/env python3
"""AETHER MINE Graphics Compiler V1 — CI-side Emscripten build driver."""
from __future__ import annotations
import argparse, datetime, hashlib, json, os, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COMPILER = Path(__file__).resolve().parent
MAX_FILES = 128
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_ASSET_BYTES = 64 * 1024 * 1024
ALLOWED_EXT = {".c", ".cc", ".cpp", ".cxx", ".h", ".hh", ".hpp", ".hxx"}

def fail(message: str) -> None:
    print(f"[AETHER GRAPHICS ERROR] {message}", file=sys.stderr)
    raise SystemExit(2)

def run(cmd, cwd=None):
    print("+", " ".join(map(str, cmd)), flush=True)
    subprocess.run(list(map(str, cmd)), cwd=cwd, check=True)

def safe_project_path(project: Path, value: str, must_exist=True) -> Path:
    if not isinstance(value, str) or not value or "\\" in value:
        fail(f"Invalid project path: {value!r}")
    p = (project / value).resolve()
    try:
        p.relative_to(project.resolve())
    except ValueError:
        fail(f"Path escapes project directory: {value}")
    if must_exist and not p.is_file() and not p.is_dir():
        fail(f"Project path does not exist: {value}")
    return p

def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", required=True, help="Project directory containing project.json")
    ap.add_argument("--raylib", required=True, help="raylib source directory")
    ap.add_argument("--out", default="dist/graphics-build")
    args = ap.parse_args()

    project = Path(args.project).resolve()
    raylib = Path(args.raylib).resolve()
    if not project.is_dir(): fail("Project directory not found")
    config_file = project / "project.json"
    if not config_file.is_file(): fail("project.json is required")
    cfg = json.loads(config_file.read_text(encoding="utf-8"))

    language = cfg.get("language")
    standard = cfg.get("standard")
    allowed = {"c": {"c11", "c17"}, "cpp": {"c++17", "c++20", "c++23"}}
    if language not in allowed or standard not in allowed[language]:
        fail("Unsupported language/standard combination")
    sources = cfg.get("sources")
    if not isinstance(sources, list) or not sources or len(sources) > MAX_FILES:
        fail(f"sources must contain 1..{MAX_FILES} source files")
    source_paths = [safe_project_path(project, s) for s in sources]
    expected_ext = {".c"} if language == "c" else {".cc", ".cpp", ".cxx"}
    if any(p.suffix.lower() not in expected_ext for p in source_paths):
        fail("All translation units must match the selected language")
    if len(set(source_paths)) != len(source_paths): fail("Duplicate source file")
    for p in source_paths:
        if p.stat().st_size > MAX_FILE_BYTES: fail(f"Source too large: {p.name}")

    include_dirs = [safe_project_path(project, d) for d in cfg.get("includeDirs", [])]
    for d in include_dirs:
        if not d.is_dir(): fail(f"Include path is not a directory: {d}")
    header_paths = []
    for d in include_dirs:
        for h in d.rglob("*"):
            if h.is_symlink():
                fail("Symlinks are not allowed in include directories")
            if h.is_file() and h.suffix.lower() in {".h", ".hh", ".hpp", ".hxx"}:
                header_paths.append(h)
    if len(source_paths) + len(header_paths) > MAX_FILES:
        fail(f"Sources and headers exceed the {MAX_FILES}-file limit")
    for h in header_paths:
        if h.stat().st_size > MAX_FILE_BYTES:
            fail(f"Header too large: {h.name}")
    assets_dir = cfg.get("assetsDir", "assets")
    assets_path = safe_project_path(project, assets_dir) if assets_dir else None
    asset_files = []
    if assets_path:
        if not assets_path.is_dir(): fail("assetsDir must be a directory")
        for p in assets_path.rglob("*"):
            if p.is_symlink(): fail("Symlinks are not allowed in assets")
            if p.is_file():
                rel = p.relative_to(assets_path).as_posix()
                if ".." in Path(rel).parts: fail("Invalid asset path")
                asset_files.append((p, rel))
        if sum(p.stat().st_size for p, _ in asset_files) > MAX_ASSET_BYTES:
            fail("Assets exceed 64 MiB limit")

    out = Path(args.out).resolve()
    if out.exists(): shutil.rmtree(out)
    out.mkdir(parents=True)
    objdir = out / "obj"
    objdir.mkdir()
    raylib_build = raylib / "build-web"
    if not (raylib_build / "raylib" / "libraylib.a").is_file() and not (raylib_build / "libraylib.a").is_file():
        run(["emcmake", "cmake", "-S", raylib, "-B", raylib_build,
             "-DPLATFORM=Web", "-DBUILD_EXAMPLES=OFF", "-DBUILD_SHARED_LIBS=OFF"])
        run(["cmake", "--build", raylib_build, "--config", "Release", "-j2"])
    lib_candidates = list(raylib_build.rglob("libraylib.a"))
    lib = lib_candidates[0] if lib_candidates else None
    if not lib: fail("raylib Web static library was not produced")

    compiler = "emcc" if language == "c" else "em++"
    std_flag = f"-std={standard}"
    objects = []
    for i, src in enumerate(source_paths):
        obj = objdir / f"unit-{i}.o"
        cmd = [compiler, std_flag, "-O2", "-Wall", "-Wextra", "-Wno-unused-parameter",
               "-I", raylib / "src", "-I", ROOT / "graphics/engine/include"]
        for inc in include_dirs: cmd += ["-I", inc]
        cmd += ["-c", src, "-o", obj]
        run(cmd, cwd=project)
        objects.append(obj)

    link = [compiler, *objects, lib, "-o", out / "game.js",
            "-sMIN_WEBGL_VERSION=2", "-sMAX_WEBGL_VERSION=2",
            "-sUSE_GLFW=3", "-sASYNCIFY", "-sALLOW_MEMORY_GROWTH=1",
            "-sFORCE_FILESYSTEM=1", "-sEXIT_RUNTIME=0",
            "-sENVIRONMENT=web", "-sASSERTIONS=1"]
    if asset_files:
        link += ["--preload-file", f"{assets_path}@/assets"]
    run(link, cwd=project)

    artifacts = []
    for name, role in [("game.js", "loader"), ("game.wasm", "wasm"), ("game.data", "asset-data")]:
        p = out / name
        if p.is_file():
            artifacts.append({"name": name, "role": role, "sizeBytes": p.stat().st_size, "sha256": sha256(p)})
    if not any(a["role"] == "loader" for a in artifacts) or not any(a["role"] == "wasm" for a in artifacts):
        fail("Required game.js/game.wasm output missing")

    asset_records = [{"path": rel, "sizeBytes": p.stat().st_size, "sha256": sha256(p)}
                     for p, rel in asset_files]
    manifest = {
        "schemaVersion": 1, "projectId": str(cfg.get("projectId") or project.name)[:128],
        "buildId": os.getenv("GITHUB_RUN_ID", "local"),
        "target": "web-wasm", "language": language, "standard": standard,
        "toolchain": {"compiler": "emscripten", "version": subprocess.check_output(
            ["emcc", "--version"], text=True).splitlines()[0],
            "raylibVersion": "6.2", "engineApiVersion": "1.0"},
        "createdAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "buildFlags": ["-O2", "-sMIN_WEBGL_VERSION=2", "-sMAX_WEBGL_VERSION=2",
                       "-sUSE_GLFW=3", "-sASYNCIFY", "-sALLOW_MEMORY_GROWTH=1"],
        "artifacts": artifacts, "assets": asset_records
    }
    (out / "build-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (out / "build.log").write_text("Build completed. See CI log for compiler diagnostics.\n", encoding="utf-8")
    print(f"[AETHER GRAPHICS] SUCCESS: {len(source_paths)} translation unit(s), {len(asset_files)} asset(s)")
    print(f"[AETHER GRAPHICS] Output: {out}")

if __name__ == "__main__":
    main()
