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

async function compileCWithClang({ Clang, LLD, setUpSysroot, source, fileName, flags }) {
  let driverStderr = "";
  let compileStderr = "";
  const driverPrintErr = (data) => { driverStderr += String(data) + "\n"; };
  const compilePrintErr = (data) => { compileStderr += String(data) + "\n"; };

  const clangPromise = Clang({ thisProgram: "clang", printErr: compilePrintErr });
  const lldPromise = LLD({ thisProgram: "wasm-ld", printErr: compilePrintErr });

  const sysrootResponse = await fetch(new URL("sysroot.tar", BROWSERCC_URL).href);
  if (!sysrootResponse.ok) {
    throw new Error(`BrowserCC sysroot download failed (${sysrootResponse.status}).`);
  }
  const sysroot = await sysrootResponse.arrayBuffer();

  // Ask the C driver for its exact frontend and linker arguments.
  const driver = await Clang({ thisProgram: "clang", printErr: driverPrintErr });
  driver.FS.writeFile(fileName, source);
  driver.FS.mkdirTree("/lib/wasm32-wasi");
  driver.FS.mkdirTree("/include/c++/v1");
  driver.FS.writeFile("/lib/wasm32-wasi/crt1-command.o", new Uint8Array(0));
  driver.FS.writeFile("/lib/wasm32-wasi/crt1-reactor.o", new Uint8Array(0));

  const driverExit = driver.callMain([fileName, ...flags, "-###"]);
  if (driverExit !== 0) {
    throw new Error(driverStderr.trim() || `Clang C driver failed with code ${driverExit}.`);
  }

  const lines = driverStderr.split("\n");
  function readInvocation(key) {
    const line = lines.find(value => value.includes(key));
    if (!line) throw new Error(`Clang did not produce the expected ${key} invocation.`);
    const quoted = line.match(/"([^"]*)"/g);
    if (!quoted) throw new Error(`Could not parse Clang ${key} arguments.`);
    const args = quoted.map(value => value.slice(1, -1)).slice(1);
    const outputIndex = args.findIndex(value => value === "-o");
    if (outputIndex < 0 || !args[outputIndex + 1])
      throw new Error(`Clang ${key} invocation has no output file.`);
    return { args, outputFileName: args[outputIndex + 1] };
  }

  const frontend = readInvocation("-cc1");
  const linker = readInvocation("wasm-ld");
  const compileDiagnostics = compileStderr;

  const clang = await clangPromise;
  clang.FS.writeFile(fileName, source);
  setUpSysroot(clang, sysroot);
  const compileExit = clang.callMain(frontend.args);
  if (compileExit !== 0) {
    return { compileOutput: compileStderr || compileDiagnostics, module: null };
  }

  const objectBytes = clang.FS.readFile(frontend.outputFileName, { encoding: "binary" });
  const lld = await lldPromise;
  lld.FS.writeFile(frontend.outputFileName, objectBytes);
  setUpSysroot(lld, sysroot);
  const linkExit = lld.callMain(linker.args);
  if (linkExit !== 0) {
    return { compileOutput: compileStderr || compileDiagnostics, module: null };
  }

  const wasmBytes = lld.FS.readFile(linker.outputFileName, { encoding: "binary" });
  return {
    compileOutput: compileDiagnostics,
    module: await WebAssembly.compile(wasmBytes)
  };
}

async function compileAndRun({ requestId, source, standard = "c11", stdin = "" }) {
  const startedAt = Date.now();
  let stdout = "", stderr = "";
  activeRequestId = requestId;
  try {
    if (typeof source !== "string" || !source.trim()) throw new Error("C source code is empty.");
    if (new TextEncoder().encode(source).length > MAX_SOURCE_SIZE)
      throw new Error("Source code exceeds the 100 KB limit.");
    if (!["c11", "c17"].includes(standard))
      throw new Error("Supported C standards: C11 and C17.");

    send("STATUS", { requestId, status: "loading", message: "Loading Clang / LLVM C compiler..." });
    const { Clang, LLD, setUpSysroot, WASI, File, OpenFile, ConsoleStdout } = await loadCompiler();
    if (activeRequestId !== requestId) return;

    send("STATUS", { requestId, status: "compiling", message: `Compiling C source (${standard.toUpperCase()})...` });
    // BrowserCC's public compile() hardcodes its driver as "clang++".
    // Its getCompilerInvocation() also places flags after the input filename,
    // so "-x c" arrives too late to change that input's language.
    // Build the C invocation directly with the "clang" driver instead.
    const result = await compileCWithClang({
      Clang, LLD, setUpSysroot, source,
      fileName: "main.c",
      flags: [`-std=${standard}`, "-O0"]
    });
    if (activeRequestId !== requestId) return;

    const compileOutput = limitText(result.compileOutput || "");
    if (!result.module) {
      send("RESULT", {
        requestId, success: false, status: "compile-error", output: "",
        errors: compileOutput || "Compilation failed.", duration: Date.now() - startedAt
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

    send("STATUS", { requestId, status: "running", message: "Compilation successful. Running C program..." });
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
      exitCode, duration: Date.now() - startedAt
    });
  } catch (error) {
    if (activeRequestId !== requestId) return;
    send("RESULT", {
      requestId, success: false, status: "error", output: limitText(stdout),
      errors: limitText([error?.message || String(error), error?.stack || ""].filter(Boolean).join("\n")),
      duration: Date.now() - startedAt
    });
  } finally {
    if (activeRequestId === requestId) activeRequestId = null;
  }
}

self.addEventListener("message", event => {
  const data = event.data || {};
  if (data.type === "COMPILE_AND_RUN") compileAndRun({
    requestId: data.requestId, source: data.source,
    standard: data.standard || "c11", stdin: data.stdin || ""
  });
  if (data.type === "CANCEL") activeRequestId = null;
});
send("READY", { message: "AETHER MINE CRAFT C Compiler Worker ready." });
