#!/usr/bin/env python3
"""Static security and integration contract checks for CRAFT Cloud Build."""
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
worker = (ROOT / "worker/publisher-worker-v2.1.1.js").read_text(encoding="utf-8")
ui = (ROOT / "craft-cloud-build.js").read_text(encoding="utf-8")
index = (ROOT / "index.html").read_text(encoding="utf-8")
for route in ["/craft/build", "/craft/build/status", "/craft/build/cancel", "/craft/build/package"]:
    assert route in worker, f"Missing Worker route: {route}"
assert "currentUser(request, env)" in worker and "user.email_verified" in worker
assert "checkBuildOrigin(request, env)" in worker
assert "WHERE build_id=? AND user_id=?" in worker
assert "CRAFT_BUILD_LIMIT_PER_HOUR = 4" in worker
assert "CRAFT_BUILD_TOTAL_BYTES = 5 * 1024 * 1024" in worker
assert "CRAFT_BUILD_FETCH_SECRET" in worker and "constantTimeEqual" in worker
assert "craftStorePackage(env,buildId" in worker and "craftReadPackage(env,buildId)" in worker
assert "CRAFT_STORAGE_GITHUB_TOKEN" in worker
assert "CRAFT_STORAGE_OWNER" in worker and "CRAFT_STORAGE_REPO" in worker
assert "craftDeletePackage(env,buildId)" in worker
assert "craftStorageBranch(buildId)" in worker and "refs/heads/" in worker
assert "env.CRAFT_BUILDS" not in worker
assert "GITHUB_TOKEN" in worker and "Authorization: 'Bearer ' + session" in ui
assert "actions/workflows/" in worker and "/cancel" in worker
assert "craft-cloud-build.js" in index
assert "Secure Cloud Build" in ui and "Cancel Cloud Build" in ui
extractor = (ROOT / "graphics/compiler/scripts/extract_craft_build_package.py").read_text(encoding="utf-8")
assert "safe_path" in extractor and "base64.b64decode" in extractor
for language, workflow in [("c", "craft-c-game-build.yml"), ("cpp", "craft-cpp-game-build.yml")]:
    text = (ROOT / ".github/workflows" / workflow).read_text(encoding="utf-8")
    assert "build_id:" in text and "run-name:" in text
    assert "build/craft-projects/{0}" in text
    assert "CRAFT_BUILD_FETCH_SECRET" in text
    assert "extract_craft_build_package.py" in text
    assert "${{ inputs.build_id }}" in text
    assert f"AETHER-MINE-CRAFT-{ 'C' if language == 'c' else 'CPP'}-GAME-WASM-${{{{ inputs.build_id }}}}" in text
print("CRAFT Cloud Build security and workflow contract checks: PASS")
