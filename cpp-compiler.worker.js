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
        throw new Error("Clang compiler module not found.");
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

  try {
    if (typeof source !== "string" || !source.trim()) {
      throw new Error("C++ source code is empty.");
    }

    if (new TextEncoder().encode(source).length > MAX_SOURCE_SIZE) {
      throw new Error("Source code exceeds the 100 KB limit.");
    }

    // Initial release supports only C++17.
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

    send("STATUS", {
      requestId,
      status: "running",
      message: "Compilation successful. Running WebAssembly program..."
    });

    const inputBytes = new TextEncoder().encode(
      String(stdin ?? "")
    );

    const decoder = new TextDecoder();

    const appendOutput = (target, chunk) => {
      const decoded = decoder.decode(chunk, {
        stream: true
      });

      if (target === "stdout") {
        stdout = limitText(stdout + decoded);
      } else {
        stderr = limitText(stderr + decoded);
      }
    };

    const fds = [
      // Standard input
      new OpenFile(new File(inputBytes)),

      // Standard output
      new ConsoleStdout(data => {
        appendOutput("stdout", data);
      }),

      // Standard error
      new ConsoleStdout(data => {
        appendOutput("stderr", data);
      })
    ];

    const wasi = new WASI([], [], fds);

    const { instance } = await WebAssembly.instantiate(
      result.module,
      {
        wasi_snapshot_preview1: wasi.wasiImport
      }
    );

    let exitCode = 0;

    try {
      exitCode = wasi.start(instance);
    } catch (error) {
      // WASI may throw when the program exits.
      if (
        error &&
        typeof error.code === "number"
      ) {
        exitCode = error.code;
      } else {
        throw error;
      }
    }

    send("RESULT", {
      requestId,
      success: exitCode === 0,
      status: exitCode === 0
        ? "completed"
        : "runtime-error",
      output: limitText(stdout),
      errors: limitText(
        [compileOutput, stderr].filter(Boolean).join("\n")
      ),
      exitCode,
      duration: Date.now() - startedAt
    });

  } catch (error) {
    send("RESULT", {
      requestId,
      success: false,
      status: "error",
      output: limitText(stdout),
      errors: limitText(
        (error && error.message)
          ? error.message
          : String(error)
      ),
      duration: Date.now() - startedAt
    });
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
});

send("READY", {
  message: "AETHER MINE CRAFT C++ Compiler Worker ready."
});
