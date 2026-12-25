# Security and Performance Design — V1.0

## 1. Threat model

Game source and imported assets are untrusted inputs. A project may contain malformed files, excessive resource requests, expensive loops, unexpected runtime behavior or invalid metadata.

Security must be applied independently to:
- project upload/validation
- compiler/build service
- artifact storage and download
- browser game runtime
- native packaging pipeline

## 2. Isolation boundaries

- Keep the editor/account origin separate from game execution.
- Do not run user-generated game HTML with editor/account privileges.
- Use a sandboxed iframe or dedicated isolated origin for browser runtime; define only the minimum required iframe permissions.
- Do not expose account tokens, publisher credentials, worker secrets or privileged APIs to game code.
- Do not provide arbitrary filesystem access.
- Do not permit unrestricted network access from the game runtime by default.
- Build service must use isolated temporary workspaces and clean them after completion.

A Web Worker alone is not a complete security boundary.

## 3. Input and artifact validation

Validate:
- project manifest schema
- path traversal and absolute paths
- source file count and total bytes
- asset count and total bytes
- allowed asset extensions and actual file signatures where practical
- maximum dimensions/duration for decoded media
- output artifact names and sizes
- build manifest hashes

Reject symbolic links, path traversal entries and unexpected executable payloads in imported archives.

## 4. Resource limits

The following are initial configurable policy values, not final performance promises:

| Resource | Initial policy |
|---|---|
| source total size | 1 MiB per project build request |
| asset total size | 50 MiB per browser build (configurable) |
| individual asset | 20 MiB initial cap |
| source file count | 100 |
| build wall-clock | 120 seconds initial cap |
| runtime session | 10 minutes initial cap for early testing |
| WebAssembly memory | configurable cap; initial test target 256 MiB |
| build output | bounded and streamed |

These values must be tuned from real tests and server capacity. Enforce limits on the trusted build service, not only in client-side JavaScript.

## 5. Runtime controls

- Stop should terminate the isolated game instance.
- Pause should suspend the game loop when supported.
- Restart should create a clean runtime instance.
- A hard timeout should destroy the isolated execution context.
- Catch and display loader, WebGL, asset and game initialization errors.
- Always release event listeners, canvas resources and object URLs.

## 6. Web security and deployment

- Pthreads are disabled in the first browser build.
- If Pthreads are introduced later, verify cross-origin isolation and COOP/COEP headers on every hosting path.
- Do not enable broad CORS as a substitute for origin isolation.
- Keep build artifacts immutable and content-addressed where possible.
- Never put signing keys or API secrets in browser code or downloadable project files.

## 7. Performance measurements

Record:
- compile duration
- WASM download/initialization duration
- asset preload duration
- frame time and FPS
- memory high-water mark where measurable
- long-task frequency
- stop/cleanup duration
- artifact size

Do not promise an FPS target until tests run on representative devices.

## 8. Test matrix

| Test | Expected outcome |
|---|---|
| malformed project manifest | rejected before compile |
| oversized source/asset | rejected with clear limit error |
| invalid asset format | validation error |
| compile timeout | job stopped and workspace cleaned |
| runtime timeout | isolated game context terminated |
| WebGL 2 unavailable | readable compatibility message |
| missing asset | runtime diagnostic, no silent success |
| repeated Run/Stop | no accumulating listeners/resources |
| malicious path in ZIP | rejected |
| missing COOP/COEP with Pthreads | threaded target not enabled |
