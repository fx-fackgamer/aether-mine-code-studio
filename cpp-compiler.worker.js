
/* =========================================================
   λ AETHER MINE CRAFT
   C++ Compiler Worker
   Compiler: Clang / LLVM via browsercc
   Runtime: WebAssembly + WASI
   Initial Standard: C++17
   ========================================================= */

"use strict";

const BROWSERCC_URL =
  "https://cdn.jsdelivr.net/npm/browsercc@0.1.1/dist/index.js";

const WASI_URL =
  "https://cdn.jsdelivr.net/npm/@bjorn3/browser_wasi_shim@0.4.2/dist/index.js";

const MAX_SOURCE_SIZE = 100 * 1024;
const MAX_OUTPUT_SIZE = 64 * 1024;

let compilerPromise = null;
let activeRequestId = null;

function send(type, data = {}) {
  self.postMessage({
    type,
    ...data
  });
}

function limitText(value, max = MAX_OUTPUT_SIZE) {
  const text = String(value ?? "");

  return text.length > max
    ? text.slice(0, max) + "\n[Output limit reached]"
    : text;
}

async function loadCompiler() {
  if (!compilerPromise) {
    compilerPromise = Promise.all([
      import(BROWSERCC_URL),
      import(WASI_URL)
    ]).then(([compiler, runtime]) => {

      if (typeof compiler.compile !== "function") {
        throw new Error(
          "Clang compiler module not found."
        );
      }

      if (
        !runtime.WASI ||
        !runtime.File ||
        !runtime.OpenFile ||
        !runtime.ConsoleStdout
      ) {
        throw new Error(
          "WASI Runtime exports are incomplete."
        );
      }

      return {
        compile: compiler.compile,
        WASI: runtime.WASI,
        File: runtime.File,
        OpenFile: runtime.OpenFile,
        ConsoleStdout: runtime.ConsoleStdout
      };

    }).catch(error => {
      compilerPromise = null;
      throw error;
    });
  }

  return compilerPromise;
}

async function compileAndRun({
  requestId,
  source,
  standard = "c++17",
  stdin = ""
}) {
  const startedAt = Date.now();

  let stdout = "";
  let stderr = "";

  activeRequestId = requestId;

  try {

    // Validate source
    if (
      typeof source !== "string" ||
      !source.trim()
    ) {
      throw new Error(
        "C++ source code is empty."
      );
    }

    if (
      new TextEncoder().encode(source).length >
      MAX_SOURCE_SIZE
    ) {
      throw new Error(
        "Source code exceeds the 100 KB limit."
      );
    }

    // Initial supported standard
    if (standard !== "c++17") {
      throw new Error(
        "Currently supported standard: C++17 only."
      );
    }

    send("STATUS", {
      requestId,
      status: "loading",
      message: "Loading Clang / LLVM compiler..."
    });

    const {
      compile,
      WASI,
      File,
      OpenFile,
      ConsoleStdout
    } = await loadCompiler();

    if (activeRequestId !== requestId) return;

    // Compile source
    send("STATUS", {
      requestId,
      status: "compiling",
      message: "Compiling C++ source..."
    });

    const result = await compile({
      source,
      fileName: "main.cpp",
      flags: [
        "-std=c++17",
        "-O0"
      ]
    });

    if (activeRequestId !== requestId) return;

    const compileOutput = limitText(
      result.compileOutput || ""
    );

    if (!result.module) {
      send("RESULT", {
        requestId,
        success: false,
        status: "compile-error",
        output: "",
        errors: compileOutput || "Compilation failed.",
        duration: Date.now() - startedAt
      });

      return;
    }

    // Prepare WASI input
    const inputBytes = new TextEncoder().encode(
      String(stdin ?? "")
    );

    const decoder = new TextDecoder();

    function appendOutput(target, chunk) {
      const decoded = decoder.decode(chunk, {
        stream: true
      });

      if (target === "stdout") {
        stdout = limitText(stdout + decoded);
      } else {
        stderr = limitText(stderr + decoded);
      }
    }

    // WASI file descriptors
    const fds = [
      new OpenFile(new File(inputBytes)),

      new ConsoleStdout(data => {
        appendOutput("stdout", data);
      }),

      new ConsoleStdout(data => {
        appendOutput("stderr", data);
      })
    ];

    const wasi = new WASI([], [], fds);

    if (activeRequestId !== requestId) return;

    send("STATUS", {
      requestId,
      status: "running",
      message: "Compilation successful. Running program..."
    });

    /*
       IMPORTANT FIX:

       WebAssembly.instantiate(WebAssembly.Module, imports)
       returns WebAssembly.Instance directly.

       Do NOT destructure { instance } here.
    */

    const instance = await WebAssembly.instantiate(
      result.module,
      {
        wasi_snapshot_preview1: wasi.wasiImport
      }
    );

    if (activeRequestId !== requestId) return;

    if (
      !instance ||
      !instance.exports
    ) {
      throw new Error(
        "WebAssembly instance initialization failed."
      );
    }

    // Run program
    let exitCode = 0;

    try {
      exitCode = wasi.start(instance);

    } catch (error) {

      if (
        error &&
        typeof error.code === "number"
      ) {
        exitCode = error.code;
      } else {
        throw error;
      }
    }

    if (activeRequestId !== requestId) return;

    // Flush remaining decoded output
    stdout += decoder.decode();
    
    send("RESULT", {
      requestId,
      success: exitCode === 0,
      status: exitCode === 0
        ? "completed"
        : "runtime-error",

      output: limitText(stdout),

      errors: limitText(
        [compileOutput, stderr]
          .filter(Boolean)
          .join("\n")
      ),

      exitCode,
      duration: Date.now() - startedAt
    });

  } catch (error) {

    if (activeRequestId !== requestId) return;

    send("RESULT", {
      requestId,
      success: false,
      status: "error",
      output: limitText(stdout),

      errors: limitText(
        [
          error?.message || String(error),
          error?.stack || ""
        ].filter(Boolean).join("\n")
      ),

      duration: Date.now() - startedAt
    });

  } finally {
    if (activeRequestId === requestId) {
      activeRequestId = null;
    }
  }
}

self.addEventListener("message", event => {
  const data = event.data || {};

  if (data.type === "COMPILE_AND_RUN") {

    compileAndRun({
      requestId: data.requestId,
      source: data.source,
      standard: data.standard || "c++17",
      stdin: data.stdin || ""
    });

  }

  if (data.type === "CANCEL") {
    activeRequestId = null;
  }
});

send("READY", {
  message:
    "AETHER MINE CRAFT C++ Compiler Worker ready."
});
