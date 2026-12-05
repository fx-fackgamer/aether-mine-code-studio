/**
 * AETHER MINE — PWA Game Publisher Worker
 * Routes: GET /health, POST /publish
 * Secrets: GITHUB_TOKEN, PUBLISHER_ACCESS_KEY
 * Variables: GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH, PAGES_BASE_URL, ALLOWED_ORIGIN
 */
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_FILE_BYTES = 7 * 1024 * 1024;
const ALLOWED_FILES = new Set([
  "index.html", "manifest.webmanifest", "sw.js",
  "icons/icon-192.png", "icons/icon-512.png", "README-BN.txt"
]);

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = env.ALLOWED_ORIGIN || "";
  const headers = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400"
  };
  if (origin && allowed && origin === allowed) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function json(data, status, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers
  }});
}
function validSlug(slug) {
  return typeof slug === "string" && slug.length >= 1 && slug.length <= 48 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}
function decodeBase64Size(value) {
  if (typeof value !== "string" || value.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) return -1;
  return Math.floor(value.length * 3 / 4) - (value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0);
}
function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
  return diff === 0;
}
async function githubRequest(env, path, options = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "AETHER-MINE-PWA-Publisher",
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text.slice(0, 300) }; }
  if (!response.ok) throw new Error(data.message || `GitHub API error ${response.status}`);
  return data;
}
async function publish(request, env, headers) {
  if (!env.GITHUB_TOKEN || !env.PUBLISHER_ACCESS_KEY || !env.GITHUB_OWNER || !env.GITHUB_REPO ||
      !env.GITHUB_BRANCH || !env.PAGES_BASE_URL || !env.ALLOWED_ORIGIN) {
    return json({ ok: false, error: "Publisher Worker configuration incomplete." }, 500, headers);
  }
  const origin = request.headers.get("Origin") || "";
  if (origin !== env.ALLOWED_ORIGIN) return json({ ok: false, error: "Origin not allowed." }, 403, headers);
  const auth = request.headers.get("Authorization") || "";
  const suppliedKey = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!constantTimeEqual(suppliedKey, env.PUBLISHER_ACCESS_KEY)) {
    return json({ ok: false, error: "Publisher authentication failed. Check the Access Key." }, 401, headers);
  }
  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > MAX_BODY_BYTES) return json({ ok: false, error: "Upload exceeds the 8 MB request limit." }, 413, headers);
  let rawBody;
  try { rawBody = await request.text(); } catch { return json({ ok: false, error: "Could not read request body." }, 400, headers); }
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return json({ ok: false, error: "Upload exceeds the 8 MB request limit." }, 413, headers);
  let body;
  try { body = JSON.parse(rawBody); } catch { return json({ ok: false, error: "Invalid JSON request." }, 400, headers); }
  const { slug, name, description = "", files } = body || {};
  if (!validSlug(slug)) return json({ ok: false, error: "Invalid game slug." }, 400, headers);
  if (typeof name !== "string" || !name.trim() || name.length > 80) return json({ ok: false, error: "Game name is required (max 80 characters)." }, 400, headers);
  if (typeof description !== "string" || description.length > 240) return json({ ok: false, error: "Description is too long." }, 400, headers);
  if (!Array.isArray(files) || files.length !== ALLOWED_FILES.size) return json({ ok: false, error: "PWA package must contain all six required files." }, 400, headers);
  const seen = new Set(); let totalBytes = 0;
  for (const file of files) {
    if (!file || !ALLOWED_FILES.has(file.path) || seen.has(file.path)) return json({ ok: false, error: "Unexpected or duplicate package file." }, 400, headers);
    seen.add(file.path);
    if (file.encoding === "base64") {
      const size = decodeBase64Size(file.content);
      if (size < 0) return json({ ok: false, error: "Invalid base64 file data." }, 400, headers);
      totalBytes += size;
    } else if (file.encoding === "utf-8" && typeof file.content === "string") {
      totalBytes += new TextEncoder().encode(file.content).byteLength;
    } else return json({ ok: false, error: "Unsupported file encoding." }, 400, headers);
  }
  if (totalBytes > MAX_TOTAL_FILE_BYTES) return json({ ok: false, error: "PWA package exceeds the 7 MB total file limit." }, 413, headers);
  for (const required of ["index.html", "manifest.webmanifest", "sw.js", "icons/icon-192.png", "icons/icon-512.png", "README-BN.txt"]) {
    if (!seen.has(required)) return json({ ok: false, error: `Required file missing: ${required}` }, 400, headers);
  }
  const owner = encodeURIComponent(env.GITHUB_OWNER), repo = encodeURIComponent(env.GITHUB_REPO), branch = encodeURIComponent(env.GITHUB_BRANCH);
  const repoPath = `/repos/${owner}/${repo}`;
  const ref = await githubRequest(env, `${repoPath}/git/ref/heads/${branch}`);
  const parentSha = ref.object.sha;
  const parentCommit = await githubRequest(env, `${repoPath}/git/commits/${parentSha}`);
  const treeEntries = [];
  for (const file of files) {
    const blob = await githubRequest(env, `${repoPath}/git/blobs`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: file.content, encoding: file.encoding })
    });
    treeEntries.push({ path: `games/${slug}/${file.path}`, mode: "100644", type: "blob", sha: blob.sha });
  }
  const tree = await githubRequest(env, `${repoPath}/git/trees`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ base_tree: parentCommit.tree.sha, tree: treeEntries })
  });
  const commit = await githubRequest(env, `${repoPath}/git/commits`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: `Publish AETHER MINE PWA game: ${name}`, tree: tree.sha, parents: [parentSha] })
  });
  await githubRequest(env, `/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sha: commit.sha, force: false })
  });
  const base = env.PAGES_BASE_URL.replace(/\/+$/, "");
  const url = `${base}/games/${slug}/`;
  return json({ ok: true, name, slug, url, commit: commit.sha,
    message: "PWA files committed. Wait for GitHub Pages deployment before opening the URL." }, 200, headers);
}
export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env), url = new URL(request.url);
    if (request.method === "OPTIONS") {
      if ((request.headers.get("Origin") || "") !== (env.ALLOWED_ORIGIN || "")) return new Response(null, { status: 403, headers });
      return new Response(null, { status: 204, headers });
    }
    if (url.pathname === "/health" && request.method === "GET") return json({ ok: true, service: "AETHER MINE PWA Game Publisher", version: "1.1.0" }, 200, headers);
    if (url.pathname === "/publish" && request.method === "POST") {
      try { return await publish(request, env, headers); }
      catch (error) { return json({ ok: false, error: error.message || "Publishing failed." }, 502, headers); }
    }
    return json({ ok: false, error: "Not found." }, 404, headers);
  }
};
