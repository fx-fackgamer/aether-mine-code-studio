/* =========================================================
   λ AETHER MINE CRAFT — C Compiler Worker
   Compiler: Clang / LLVM via browsercc
   Runtime: WebAssembly + WASI
   Supported standards: C11, C17 (compiler flag selection)
   ========================================================= */
"use strict";

const BROWSERCC_URL = "https://cdn.jsdelivr.net/npm/browsercc@0.1.1/dist/index.js";
const WASI_URL = "https://cdn.jsdelivr.net/npm/@bjorn3/browser_wasi_shim@0.4.2/dist/index.js";
const MAX_SOURCE_SIZE = 100 * 1024;
const MAX_OUTPUT_SIZE = 64 * 1024;
let compilerPromise = null;
let activeRequestId = null;

function send(type, data = {}) { self.postMessage({ type, ...data }); }
function limitText(value, max = MAX_OUTPUT_SIZE) {
  const text = String(value ?? "");
  return text.length > max ? text.slice(0, max) + "\n[Output limit reached]" : text;
}

async function loadCompiler() {
  if (!compilerPromise) {
    compilerPromise = Promise.all([import(BROWSERCC_URL), import(WASI_URL)])
      .then(([compiler, runtime]) => {
        if (typeof compiler.Clang !== "function" || typeof compiler.LLD !== "function" ||
            typeof compiler.setUpSysroot !== "function")
          throw new Error("BrowserCC Clang/LLD compiler exports are incomplete.");
        if (!runtime.WASI || !runtime.File || !runtime.OpenFile || !runtime.ConsoleStdout)
          throw new Error("WASI Runtime exports are incomplete.");
        return {
          Clang: compiler.Clang, LLD: compiler.LLD,
          setUpSysroot: compiler.setUpSysroot,
          WASI: runtime.WASI, File: runtime.File,
          OpenFile: runtime.OpenFile, ConsoleStdout: runtime.ConsoleStdout
        };
      }).catch(error => { compilerPromise = null; throw error; });
  }
  return compilerPromise;
}

function parseDiagnostics(text) {
  const entries = [];
  const pattern = /^(.*?):(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.*)$/;
  const linker = /^(?:wasm-ld|ld\.lld|clang(?:\+\+)?)\s*:\s*(error|warning):\s*(.*)$/;
  for (const line of String(text || "").split(/\r?\n/)) {
    let match = line.trim().match(pattern);
    if (match) {
      entries.push({
        severity: match[4] === "fatal error" ? "error" : match[4],
        file: match[1], line: Number(match[2]), column: Number(match[3]),
        message: match[5]
      });
      continue;
    }
    match = line.trim().match(linker);
    if (match) entries.push({
      severity: match[1], file: "", line: 0, column: 0, message: match[2]
    });
  }
  return entries;
}

async function compileProjectWithClang({
  Clang, LLD, setUpSysroot, files, language, standard, config, onProgress
}) {
  let driverStderr = "", compileStderr = "";
  const driverPrintErr = data => { driverStderr += String(data) + "\n"; };
  const compilePrintErr = data => { compileStderr += String(data) + "\n"; };
  const clangPromise = Clang({
    thisProgram: language === "cpp" ? "clang++" : "clang",
    printErr: compilePrintErr
  });
  const lldPromise = LLD({ thisProgram: "wasm-ld", printErr: compilePrintErr });
  onProgress?.("preparing", 12, "Preparing project files and compiler environment");
  const sysrootResponse = await fetch(new URL("sysroot.tar", BROWSERCC_URL).href);
  if (!sysrootResponse.ok)
    throw new Error(`BrowserCC sysroot download failed (${sysrootResponse.status}).`);
  const sysroot = await sysrootResponse.arrayBuffer();
  const driver = await Clang({
    thisProgram: language === "cpp" ? "clang++" : "clang",
    printErr: driverPrintErr
  });
  const sourcePaths = Object.keys(files)
    .filter(path => language === "c" ? /\.c$/i.test(path) : /\.(cpp|cc|cxx)$/i.test(path))
    .sort();
  if (!sourcePaths.length) throw new Error("Project-এ কোনো compileযোগ্য Source File নেই।");
  sourcePaths.forEach(path => {
    driver.FS.mkdirTree(path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '/');
    driver.FS.writeFile('/' + path, files[path]);
  });
  driver.FS.mkdirTree('/lib/wasm32-wasi');
  driver.FS.mkdirTree('/include/c++/v1');
  driver.FS.writeFile('/lib/wasm32-wasi/crt1-command.o', new Uint8Array(0));
  driver.FS.writeFile('/lib/wasm32-wasi/crt1-reactor.o', new Uint8Array(0));
  const flags = [`-std=${standard}`, `-${config.optimization || 'O0'}`, '-I/'];
  (config.includeDirs || []).forEach(dir => flags.push('-I/' + dir));
  (config.defines || []).forEach(def => flags.push('-D' + def));
  const driverArgs = [
    ...sourcePaths.map(path => '/' + path), ...flags,
    '-o', '/aether-craft-output.wasm', '-###'
  ];
  const driverExit = driver.callMain(driverArgs);
  if (driverExit !== 0)
    throw new Error(driverStderr.trim() || `Clang driver failed with code ${driverExit}.`);
  const lines = driverStderr.split('\n').filter(Boolean);
  function parseInvocation(line, label) {
    const quoted = line.match(/"([^"\\]*(?:\\.[^"\\]*)*)"/g);
    if (!quoted) throw new Error(`Could not parse ${label} invocation.`);
    const args = quoted.map(value => value.slice(1, -1));
    const idx = args.findIndex(value => value === '-o');
    if (idx < 0 || !args[idx + 1])
      throw new Error(`${label} invocation has no output file.`);
    return { args: args.slice(1), output: args[idx + 1] };
  }
  const ccLines = lines.filter(line => line.includes('"-cc1"'));
  const linkLine = lines.find(line => line.includes('wasm-ld'));
  if (ccLines.length !== sourcePaths.length || !linkLine)
    throw new Error(
      `Clang generated ${ccLines.length} compile jobs for ${sourcePaths.length} source files; expected one link job.\n${driverStderr}`
    );
  const clang = await clangPromise;
  setUpSysroot(clang, sysroot);
  sourcePaths.forEach(path => {
    if (path.includes("/")) clang.FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
    clang.FS.writeFile("/" + path, files[path]);
  });
  for (let i = 0; i < ccLines.length; i++) {
    const invocation = parseInvocation(ccLines[i], 'Clang frontend');
    onProgress?.(
      "compiling",
      20 + Math.round(58 * ((i + 1) / Math.max(1, ccLines.length))),
      `Compiling ${i + 1}/${ccLines.length}: ${sourcePaths[i]}`
    );
    const exit = clang.callMain(invocation.args);
    if (exit !== 0) {
      const output = compileStderr || driverStderr;
      return {
        compileOutput: output, diagnostics: parseDiagnostics(output), module: null,
        sourceCount: sourcePaths.length
      };
    }
  }
  onProgress?.("linking", 82, "Linking object files");
  const linker = parseInvocation(linkLine, 'wasm-ld');
  const lld = await lldPromise;
  setUpSysroot(lld, sysroot);
  const objectPaths = [];
  ccLines.forEach(line => {
    const inv = parseInvocation(line, 'Clang frontend');
    objectPaths.push(inv.output);
  });
  objectPaths.forEach(path =>
    lld.FS.writeFile(path, clang.FS.readFile(path, { encoding: 'binary' }))
  );
  const linkExit = lld.callMain(linker.args);
  if (linkExit !== 0) {
    const output = compileStderr || driverStderr;
    return {
      compileOutput: output, diagnostics: parseDiagnostics(output), module: null,
      sourceCount: sourcePaths.length
    };
  }
  onProgress?.("validating", 91, "Validating generated WebAssembly module");
  const wasmBytes = lld.FS.readFile(linker.output, { encoding: 'binary' });
  return {
    compileOutput: compileStderr,
    diagnostics: parseDiagnostics(compileStderr),
    module: await WebAssembly.compile(wasmBytes),
    sourceCount: sourcePaths.length
  };
}

async function compileAndRun({ requestId, source, files = null, language = "c", standard = "c11", stdin = "", buildConfig = {} }) {
  const startedAt = Date.now();
  let stdout = "", stderr = "";
  activeRequestId = requestId;
  try {
    if (language !== "c" && language !== "cpp") throw new Error("Unsupported CRAFT language.");
    const validStandard = language === "c" ? ["c11","c17"].includes(standard) : ["c++17","c++20","c++23"].includes(standard);
    if (!validStandard) throw new Error("Unsupported language standard: " + standard);
    const projectFiles = files && typeof files === "object" ? files : { [language === "c" ? "main.c" : "main.cpp"]: source };
    const paths = Object.keys(projectFiles);
    if (!paths.length || paths.length > 200) throw new Error("Project Source File count is invalid (1–200).");
    let totalBytes = 0;
    for (const path of paths) {
      if (typeof projectFiles[path] !== "string" || path.startsWith('/') || path.split('/').includes('..')) throw new Error("Invalid project file: " + path);
      totalBytes += new TextEncoder().encode(projectFiles[path]).length;
    }
    if (totalBytes > 8 * 1024 * 1024) throw new Error("Project source size exceeds 8 MB.");
    const sourceCount = paths.filter(path => language === "c" ? /\.c$/i.test(path) : /\.(cpp|cc|cxx)$/i.test(path)).length;
    if (!sourceCount) throw new Error("Project-এ Source File পাওয়া যায়নি।");
    send("STATUS", { requestId, status: "loading", progress: 4, stage: "loading", message: "Loading Clang / LLVM multi-file compiler..." });
    const { Clang, LLD, setUpSysroot, WASI, File, OpenFile, ConsoleStdout } = await loadCompiler();
    if (activeRequestId !== requestId) return;
    send("STATUS", { requestId, status: "preparing", progress: 12, stage: "preparing", message: `${sourceCount}টি Source File প্রস্তুত হচ্ছে...` });
    const result = await compileProjectWithClang({
      Clang, LLD, setUpSysroot, files: projectFiles, language, standard,
      config: buildConfig || {},
      onProgress: (stage, progress, message) => send("STATUS", {
        requestId, status: stage, stage, progress, message
      })
    });
    if (activeRequestId !== requestId) return;

    const compileOutput = limitText(result.compileOutput || "");
    if (!result.module) {
      send("RESULT", {
        requestId, success: false, status: "compile-error", output: "",
        errors: compileOutput || "Compilation failed.",
        diagnostics: result.diagnostics || parseDiagnostics(compileOutput),
        duration: Date.now() - startedAt, progress: 100
      });
      return;
    }

    const inputBytes = new TextEncoder().encode(String(stdin ?? ""));
    const stdoutDecoder = new TextDecoder();
    const stderrDecoder = new TextDecoder();
    function appendOutput(target, chunk) {
      const decoder = target === "stdout" ? stdoutDecoder : stderrDecoder;
      const decoded = decoder.decode(chunk, { stream: true });
      if (target === "stdout") stdout = limitText(stdout + decoded);
      else stderr = limitText(stderr + decoded);
    }

    const fds = [
      new OpenFile(new File(inputBytes)),
      new ConsoleStdout(data => appendOutput("stdout", data)),
      new ConsoleStdout(data => appendOutput("stderr", data))
    ];
    const wasi = new WASI([], [], fds);
    if (activeRequestId !== requestId) return;

    send("STATUS", { requestId, status: "running", progress: 96, stage: "running", message: `Compilation successful (${result.sourceCount} source files linked). Running program...` });
    const instance = await WebAssembly.instantiate(result.module, {
      wasi_snapshot_preview1: wasi.wasiImport
    });
    if (activeRequestId !== requestId) return;
    if (!instance || !instance.exports) throw new Error("WebAssembly instance initialization failed.");

    let exitCode = 0;
    try { exitCode = wasi.start(instance); }
    catch (error) {
      if (error && typeof error.code === "number") exitCode = error.code;
      else throw error;
    }
    if (activeRequestId !== requestId) return;

    stdout += stdoutDecoder.decode();
    stderr += stderrDecoder.decode();
    send("RESULT", {
      requestId, success: exitCode === 0,
      status: exitCode === 0 ? "completed" : "runtime-error",
      output: limitText(stdout),
      errors: limitText([compileOutput, stderr].filter(Boolean).join("\n")),
      exitCode, duration: Date.now() - startedAt,
      diagnostics: result.diagnostics || [], progress: 100
    });
  } catch (error) {
    if (activeRequestId !== requestId) return;
    send("RESULT", {
      requestId, success: false, status: "error", output: limitText(stdout),
      errors: limitText([error?.message || String(error), error?.stack || ""].filter(Boolean).join("\n")),
      diagnostics: parseDiagnostics([error?.message || String(error), error?.stack || ""].join("\n")),
      duration: Date.now() - startedAt, progress: 100
    });
  } finally {
    if (activeRequestId === requestId) activeRequestId = null;
  }
}

self.addEventListener("message", event => {
  const data = event.data || {};
  if (data.type === "COMPILE_AND_RUN") compileAndRun({
    requestId: data.requestId, source: data.source, files: data.files,
    language: data.language || "c", buildConfig: data.buildConfig || {},
    standard: data.standard || "c11", stdin: data.stdin || ""
  });
  if (data.type === "CANCEL") activeRequestId = null;
});
send("READY", { message: "AETHER MINE CRAFT Multi-file Build Worker ready." });
