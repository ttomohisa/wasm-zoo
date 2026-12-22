// WASM Zoo Consumer API v1 ESM adapter for QPDF.
// The legacy browser wrapper remains supported; this module is an additive interface.
export const API_VERSION = 1;

export const packageInfo = Object.freeze({
  apiVersion: API_VERSION,
  package: "qpdf",
  name: "qpdf",
  kind: "cli",
  tool: "qpdf",
  defaultProfile: "browser-full",
  classicScript: "browser-qpdf.js",
  requires: Object.freeze(["browser document", "WebAssembly", "Web Worker"])
});

let classicPromise = null;

function resolveBaseUrl(value, moduleUrl = import.meta.url) {
  // Only the static core URLs in index.mjs should become bundler assets.
  // Turbopack emits root-relative assets and a file: module URL even on HTTP.
  const base = moduleUrl.startsWith("file:") ? document.baseURI : moduleUrl;
  const url = new URL(value || "./", base);
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

function legacyApi() { return globalThis.WasmZooQpdf; }

async function ensureLegacy(baseUrl) {
  if (legacyApi()) return legacyApi();
  if (typeof document === "undefined") throw new Error("QPDF Consumer API requires a browser document to load browser-qpdf.js.");
  if (!classicPromise) {
    const scriptUrl = new URL(packageInfo.classicScript, baseUrl).href;
    classicPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = scriptUrl;
      script.async = true;
      script.onload = () => legacyApi() ? resolve(legacyApi()) : reject(new Error("browser-qpdf.js loaded without exposing WasmZooQpdf."));
      script.onerror = () => reject(new Error(`Failed to load QPDF legacy runtime: ${scriptUrl}`));
      document.head.append(script);
    }).catch((error) => { classicPromise = null; throw error; });
  }
  return classicPromise;
}

export function isSupported() {
  return typeof document !== "undefined" && typeof Worker !== "undefined" && typeof WebAssembly !== "undefined";
}

function joined(lines) { return lines.length ? lines.join("\n") + "\n" : ""; }

const inputPath = "/input.pdf";
const outputPath = "/output.pdf";

function pdfInput(data, name = inputPath) {
  if (!(data instanceof Blob || data instanceof ArrayBuffer || ArrayBuffer.isView(data))) {
    throw new TypeError("Expected a PDF as a File, Blob, ArrayBuffer or typed array.");
  }
  return { name, data };
}

function pdfBytes(file) {
  if (!file?.data?.byteLength) throw new Error("QPDF produced no PDF output.");
  return file.data;
}

function pageRange(pages) {
  if (Array.isArray(pages)) {
    if (!pages.length) throw new RangeError("Select at least one page.");
    for (const page of pages) {
      if (!Number.isSafeInteger(page) || page < 1) throw new RangeError("Page numbers must be positive integers.");
    }
    return pages.join(",");
  }
  if (typeof pages !== "string" || !pages.trim() || pages.includes("\0")) {
    throw new TypeError("Provide a QPDF page range or an array of page numbers.");
  }
  // QPDF validates the range grammar and bounds. Pass it as an option value.
  return pages.trim();
}

function passwordValue(value, name, allowEmpty = false) {
  if (typeof value !== "string" || (!allowEmpty && !value.length) || value.includes("\0")) {
    throw new TypeError("Invalid " + name + ".");
  }
  if (!allowEmpty && new TextEncoder().encode(value).length > 127) {
    throw new RangeError(name + " exceeds 127 UTF-8 bytes.");
  }
  return value;
}

function createOperations(exec) {
  // Only forward execution controls. File paths and CLI arguments stay internal.
  function run(args, files, options, output = {}) {
    const { timeoutMs, onLog, onStdout, onStderr } = options;
    return exec(args, { files, ...output, timeoutMs, onLog, onStdout, onStderr });
  }

  async function write(args, files, options) {
    const result = await run([...args, outputPath], files, options, { outputs: [outputPath] });
    return { data: pdfBytes(result.files[0]), stderr: result.stderr };
  }

  return {
    async merge(inputs, options = {}) {
      if (!Array.isArray(inputs) || !inputs.length) throw new TypeError("merge requires at least one PDF.");
      const files = Array.from(inputs, (data, i) => pdfInput(data, "/source-" + i + ".pdf"));
      const args = ["--empty", "--pages", ...files.map(file => file.name), "--"];
      return (await write(args, files, options)).data;
    },

    async split(input, options = {}) {
      const { pagesPerFile = 1 } = options;
      if (!Number.isSafeInteger(pagesPerFile) || pagesPerFile < 1 || pagesPerFile > 2147483647) {
        throw new RangeError("pagesPerFile must be a positive 32-bit integer.");
      }
      const result = await run([inputPath, "--split-pages=" + pagesPerFile, "/parts/%d.pdf"],
        [pdfInput(input)], options, { dirs: ["/parts"], collectDirs: ["/parts"] });
      if (!result.files.length) throw new Error("QPDF produced no split pages.");
      // QPDF names each file by the first page or the inclusive page range.
      const firstPage = file => parseInt(file.name.slice("/parts/".length), 10);
      return result.files.sort((a, b) => firstPage(a) - firstPage(b)).map(pdfBytes);
    },

    async extract(input, options = {}) {
      const args = [inputPath, "--pages", ".", "--range=" + pageRange(options.pages), "--"];
      return (await write(args, [pdfInput(input)], options)).data;
    },

    async repair(input, options = {}) {
      const { data, stderr } = await write([inputPath], [pdfInput(input)], options);
      return { data, warnings: stderr.split(/\r?\n/).filter(Boolean) };
    },

    async encrypt(input, options = {}) {
      const { bits = 256, ownerPassword } = options;
      if (bits !== 256) throw new RangeError("encrypt supports only 256-bit AES.");
      const password = passwordValue(options.password, "password");
      const owner = ownerPassword === undefined
        ? Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("")
        : passwordValue(ownerPassword, "ownerPassword");
      if (owner === password) throw new RangeError("Use a distinct ownerPassword.");
      const args = [inputPath, "--encrypt", "--user-password=" + password, "--owner-password=" + owner, "--bits=256", "--"];
      return (await write(args, [pdfInput(input)], options)).data;
    },

    async decrypt(input, options = {}) {
      const password = passwordValue(options.password, "password", true);
      return (await write(["--password=" + password, "--decrypt", inputPath], [pdfInput(input)], options)).data;
    },

    async linearize(input, options = {}) {
      return (await write([inputPath, "--linearize"], [pdfInput(input)], options)).data;
    },

    async pageCount(input, options = {}) {
      const { stdout } = await run(["--show-npages", inputPath], [pdfInput(input)], options);
      if (!/^\d+$/.test(stdout.trim())) throw new Error("QPDF returned an invalid page count.");
      return Number(stdout);
    },

    async check(input, options = {}) {
      return run(["--check", inputPath], [pdfInput(input)], options);
    }
  };
}

function createRuntime(runner, profile) {
  let disposed = false;
  const runtime = {
    apiVersion: API_VERSION,
    package: packageInfo.package,
    kind: packageInfo.kind,
    tool: packageInfo.tool,
    profile,
    async exec(args = [], options = {}) {
      if (disposed) throw new Error("QPDF Consumer API runtime has been disposed.");
      if (!Array.isArray(args)) throw new TypeError("args must be an array of CLI arguments.");
      const opts = options || {};
      const stdoutLines = [];
      const stderrLines = [];
      const onLog = typeof opts.onLog === "function" ? opts.onLog : null;
      const onStdout = typeof opts.onStdout === "function" ? opts.onStdout : null;
      const onStderr = typeof opts.onStderr === "function" ? opts.onStderr : null;
      const forwardLog = (event = {}) => {
        const stream = event.stream === "stdout" ? "stdout" : "stderr";
        const message = String(event.message ?? "");
        (stream === "stdout" ? stdoutLines : stderrLines).push(message);
        onLog?.({ stream, message });
        if (stream === "stdout") onStdout?.(message); else onStderr?.(message);
      };
      const { onLog: _oldOnLog, onStdout: _oldStdout, onStderr: _oldStderr, ...legacyOptions } = opts;
      const result = await runner.exec([...args], { ...legacyOptions, onLog: forwardLog });
      return {
        exitCode: Number(result?.exitCode ?? 0),
        stdout: typeof result?.stdout === "string" ? result.stdout : joined(stdoutLines),
        stderr: typeof result?.stderr === "string" ? result.stderr : joined(stderrLines),
        files: Array.isArray(result?.files) ? result.files : []
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (typeof runner.dispose === "function") runner.dispose();
    }
  };
  return Object.freeze({ ...runtime, ...createOperations(runtime.exec) });
}

export async function load(options = {}) {
  if (!isSupported()) throw new Error("QPDF Consumer API is not supported in this browser context. Required: " + packageInfo.requires.join(", ") + ".");
  const baseUrl = resolveBaseUrl(options.baseUrl);
  const legacy = await ensureLegacy(baseUrl);
  const runner = legacy.loadHosted({
    baseUrl: baseUrl.href,
    coreJsUrl: options.coreJsUrl ? new URL(options.coreJsUrl, baseUrl).href : undefined,
    wasmUrl: options.wasmUrl ? new URL(options.wasmUrl, baseUrl).href : undefined
  });
  if (typeof runner.load === "function") await runner.load();
  return createRuntime(runner, options.profile || packageInfo.defaultProfile);
}

export default Object.freeze({ API_VERSION, packageInfo, isSupported, load });
