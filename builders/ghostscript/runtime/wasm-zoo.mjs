// WASM Zoo Consumer API v1. Both environments use these operations and errors.
export const API_VERSION = 1;
export const packageInfo = Object.freeze({
  apiVersion: API_VERSION,
  package: "ghostscript",
  name: "Ghostscript",
  kind: "cli",
  tool: "gs",
  defaultProfile: "browser-full",
  classicScript: "browser-ghostscript.js",
  requires: Object.freeze(["browser document or dedicated worker", "WebAssembly", "Web Worker"])
});

export class GhostscriptError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.code = code;
    this.name = code === "GHOSTSCRIPT_TIMEOUT" ? "TimeoutError" :
      code === "GHOSTSCRIPT_ABORTED" ? "AbortError" : "GhostscriptError";
  }
}

export class GhostscriptExitError extends GhostscriptError {
  constructor(message, result, options) {
    super("GHOSTSCRIPT_EXIT", message, options);
    this.name = "GhostscriptExitError";
    this.exitCode = result.exitCode;
    this.stdout = result.stdout ?? "";
    this.stderr = result.stderr ?? "";
    this.files = result.files ?? [];
  }
}

function integer(value, name, min = 1, max = 2147483647) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(name + " must be an integer from " + min + " to " + max + ".");
  }
  return value;
}

function inputSize(data) {
  if (data instanceof Blob) return data.size;
  if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) return data.byteLength;
  throw new TypeError("Expected a File, Blob, ArrayBuffer or typed array.");
}

function validateExec(args, opts) {
  if (!Array.isArray(args)) throw new TypeError("Expected an array of CLI arguments.");
  for (const arg of args) {
    if (typeof arg !== "string" || arg.includes("\0")) throw new TypeError("CLI arguments must be NUL-free strings.");
  }
  if (!opts || typeof opts !== "object" || Array.isArray(opts)) throw new TypeError("Invalid execution options.");
  if (opts.timeoutMs !== undefined) integer(opts.timeoutMs, "timeoutMs", 0);
  if (opts.inputMode !== undefined && !["auto", "memfs", "workerfs"].includes(opts.inputMode)) {
    throw new TypeError("Invalid inputMode.");
  }
  if (opts.signal !== undefined && !(opts.signal instanceof AbortSignal)) throw new TypeError("Expected an AbortSignal.");
  for (const key of ["onInput", "onLog", "onStdout", "onStderr"]) {
    if (opts[key] !== undefined && typeof opts[key] !== "function") throw new TypeError(key + " must be a function.");
  }
  const names = new Set();
  for (const key of ["files", "outputs", "dirs", "collectDirs"]) {
    if (opts[key] === undefined) continue;
    if (!Array.isArray(opts[key])) throw new TypeError(key + " must be an array.");
    for (const item of opts[key]) {
      const path = key === "files" ? item?.name : item;
      if (typeof path !== "string" || !path || path.includes("\0")) throw new TypeError("Invalid virtual path in " + key);
      if (key === "files") {
        if (names.has(path)) throw new RangeError("Duplicate input path.");
        names.add(path);
        inputSize(item.data);
      }
    }
  }
}

function outputError(message) {
  return new GhostscriptError("GHOSTSCRIPT_OUTPUT", message);
}

function abortError() {
  return new GhostscriptError("GHOSTSCRIPT_ABORTED", "Ghostscript job was cancelled.");
}

function checkedBytes(file, signature) {
  const bytes = file?.data;
  if (!bytes?.length || !signature.every((b, i) => bytes[i] === b)) {
    throw outputError("Ghostscript did not produce the expected output.");
  }
  return bytes;
}

const formats = {
  png:  { device: "png16m", signature: [137, 80, 78, 71, 13, 10, 26, 10] },
  jpeg: { device: "jpeg", signature: [255, 216, 255] },
  bmp:  { device: "bmp16m", signature: [66, 77] },
  tiff: { device: "tiff24nc", signature: [73, 73, 42, 0] }
};
const pdfPath = "/input.pdf";
const pdfSignature = [37, 80, 68, 70, 45]; // %PDF-

function createOperations(exec) {
  // Only execution controls cross the helper boundary. All paths, devices and
  // PostScript code are fixed here. Arbitrary arguments belong to exec().
  async function run(input, options, args, output, name = pdfPath) {
    if (typeof options !== "object" || Array.isArray(options)) throw new TypeError("Invalid operation options.");
    const { inputMode, onInput, timeoutMs, signal, onLog, onStdout, onStderr } = options;
    if (signal?.aborted) throw abortError();
    const size = inputSize(input);
    if (!size) throw new GhostscriptError("GHOSTSCRIPT_INPUT", "Expected a nonempty document.");
    // gs also accepts PostScript and can produce a blank PDF for empty or
    // whitespace input. Allow a leading preamble without reading a large File.
    if (name === pdfPath) {
      const length = Math.min(size, 1024 + pdfSignature.length - 1);
      const header = input instanceof Blob ? new Uint8Array(await input.slice(0, length).arrayBuffer()) :
        ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, length) :
        new Uint8Array(input, 0, length);
      if (!new TextDecoder().decode(header).includes("%PDF-")) {
        throw new GhostscriptError("GHOSTSCRIPT_INPUT", "Expected a PDF header within the first 1024 bytes.");
      }
    }
    return exec(["-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-dPDFSTOPONERROR", ...args], {
      inputMode, onInput, timeoutMs, signal, onLog, onStdout, onStderr,
      files: [{ name, data: input }], ...output
    });
  }

  async function convert(input, options, device, flags, path, name = pdfPath) {
    const result = await run(input, options, ["-sDEVICE=" + device, ...flags, "-sOutputFile=" + path, name],
      { outputs: [path] }, name);
    const file = result.files.find(file => file.name === path);
    if (!file) throw outputError("Ghostscript did not create " + path);
    return file;
  }

  async function writePdf(input, options, flags, name, device = "pdfwrite") {
    const file = await convert(input, options, device, flags, "/output.pdf", name);
    return checkedBytes(file, pdfSignature);
  }

  async function images(input, options, first, last) {
    const { format = "png", dpi = 150, jpegQuality } = options;
    if (typeof format !== "string" || !Object.hasOwn(formats, format)) throw new RangeError("Unsupported image format.");
    const { device, signature } = formats[format];
    const args = ["-sDEVICE=" + device, "-r" + integer(dpi, "dpi", 1, 2400),
      "-dTextAlphaBits=4", "-dGraphicsAlphaBits=4", "-dFirstPage=" + integer(first, "firstPage")];
    if (last !== undefined) args.push("-dLastPage=" + integer(last, "lastPage", first));
    if (jpegQuality !== undefined) {
      if (format !== "jpeg") throw new RangeError("jpegQuality requires JPEG output.");
      args.push("-dJPEGQ=" + integer(jpegQuality, "jpegQuality", 1, 100));
    }
    args.push("-sOutputFile=/out/page-%d." + format, pdfPath);
    const { files } = await run(input, options, args, { dirs: ["/out"], collectDirs: ["/out"] });
    if (!files.length) throw outputError("Ghostscript rendered no pages in the requested range.");
    const number = file => parseInt(file.name.slice("/out/page-".length), 10);
    return files.sort((a, b) => number(a) - number(b)).map(file => checkedBytes(file, signature));
  }

  return {
    async renderPage(input, options = {}) {
      const { page = 1 } = options;
      const [image] = await images(input, options, page, page);
      return image;
    },
    async renderPages(input, options = {}) {
      const { firstPage = 1, lastPage } = options;
      return images(input, options, firstPage, lastPage);
    },
    async compressPdf(input, options = {}) {
      const { preset = "ebook" } = options;
      if (!["screen", "ebook", "printer", "prepress", "default"].includes(preset)) {
        throw new RangeError("Unknown Ghostscript PDF preset.");
      }
      return writePdf(input, options, ["-dPDFSETTINGS=/" + preset]);
    },
    async grayscalePdf(input, options = {}) {
      return writePdf(input, options, ["-sColorConversionStrategy=Gray"]);
    },
    async rasterizePdf(input, options = {}) {
      const { dpi = 150 } = options;
      return writePdf(input, options, ["-r" + integer(dpi, "dpi", 1, 2400)], pdfPath, "pdfimage24");
    },
    async postscriptToPdf(input, options = {}) {
      const { epsCrop = false } = options;
      if (typeof epsCrop !== "boolean") throw new TypeError("epsCrop must be a boolean.");
      return writePdf(input, options, epsCrop ? ["-dEPSCrop"] : [], "/input.ps");
    },
    async pdfToPostscript(input, options = {}) {
      const file = await convert(input, options, "ps2write", [], "/output.ps");
      return checkedBytes(file, [37, 33, 80, 83]); // %!PS
    },
    async extractText(input, options = {}) {
      const file = await convert(input, options, "txtwrite", ["-dTextFormat=3"], "/output.txt");
      return new TextDecoder().decode(file.data);
    },
    async pageCount(input, options = {}) {
      const { stdout } = await run(input, options, ["-dNODISPLAY", "--permit-file-read=" + pdfPath,
        "-c", "(/input.pdf) (r) file runpdfbegin pdfpagecount = quit"]);
      const count = Number(stdout);
      if (!/^\d+$/.test(stdout.trim()) || !Number.isSafeInteger(count)) throw outputError("Invalid PDF page count.");
      return count;
    }
  };
}

// Cancelling one caller while the shared core is loading must leave the
// download and any concurrent calls intact.
async function waitForLoad(pending, signal) {
  if (!signal) return pending;
  let abort;
  try {
    return await Promise.race([pending, new Promise((_, reject) => {
      abort = () => reject(abortError());
      signal.addEventListener("abort", abort, { once: true });
    })]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}

// Named imports have no dispose() method. Release the compiled code and the
// worker after 30 seconds of inactivity, even if all callers cancelled.
export function createSharedOperations(load) {
  let pending, expiry, active = 0;
  return createOperations(async (args, options) => {
    validateExec(args, options);
    if (options.signal?.aborted) throw abortError();
    clearTimeout(expiry);
    active++;
    try {
      if (!pending) {
        const request = load();
        pending = request;
        // The original download may outlive all its callers and the idle timer.
        request.catch(() => { if (pending === request) pending = undefined; });
      }
      const runtime = await waitForLoad(pending, options.signal);
      return await runtime.exec(args, options);
    } finally {
      if (--active === 0 && pending) {
        const idle = pending;
        expiry = setTimeout(() => {
          pending = undefined;
          idle.then(runtime => runtime.dispose(), () => {});
        }, 30000);
        expiry.unref?.();
      }
    }
  });
}

function joined(lines) { return lines.length ? lines.join("\n") + "\n" : ""; }

export function createRuntime(runner, profile) {
  let disposed = false;
  async function exec(args = [], options = {}) {
    if (disposed) throw new GhostscriptError("GHOSTSCRIPT_DISPOSED", "Ghostscript runtime has been disposed.");
    validateExec(args, options);
    if (options.signal?.aborted) throw abortError();
    const { onLog, onStdout, onStderr } = options;
    const stdout = [], stderr = [];
    // The original classic wrapper reports its output only via onLog.
    const forward = ({ stream, message }) => {
      if (!runner.capturesOutput) (stream === "stdout" ? stdout : stderr).push(message);
      onLog?.({ stream, message });
      if (stream === "stdout") onStdout?.(message);
      else onStderr?.(message);
    };
    let result;
    try {
      result = await runner.exec([...args], {
        ...options, onLog: !runner.capturesOutput || onLog || onStdout || onStderr ? forward : undefined
      });
    } catch (cause) {
      if (cause instanceof GhostscriptError) throw cause;
      if (Number.isInteger(cause?.exitCode)) throw new GhostscriptExitError(cause.message, cause, { cause });
      const code = cause?.name === "TimeoutError" ? "GHOSTSCRIPT_TIMEOUT" :
        cause?.name === "AbortError" ? "GHOSTSCRIPT_ABORTED" : "GHOSTSCRIPT_RUNTIME";
      const error = new GhostscriptError(code, cause?.message ?? String(cause), { cause });
      if (Array.isArray(cause?.files)) error.files = cause.files;
      throw error;
    }
    const normalized = {
      exitCode: Number(result.exitCode ?? 0),
      stdout: result.stdout ?? joined(stdout),
      stderr: result.stderr ?? joined(stderr),
      files: result.files ?? []
    };
    if (normalized.exitCode !== 0) throw new GhostscriptExitError("Ghostscript exited with code " + normalized.exitCode, normalized);
    return normalized;
  }
  return Object.freeze({
    apiVersion: API_VERSION, package: packageInfo.package, kind: packageInfo.kind, tool: packageInfo.tool, profile,
    exec, ...createOperations(exec),
    dispose() {
      if (disposed) return;
      disposed = true;
      runner.dispose?.();
    }
  });
}

let classicPromise;
async function ensureLegacy(baseUrl) {
  if (globalThis.WasmZooGhostscript) return globalThis.WasmZooGhostscript;
  if (!classicPromise) {
    const scriptUrl = new URL(packageInfo.classicScript, baseUrl).href;
    if (typeof document === "undefined") {
      // A dedicated worker has no script elements. Use the host's URL as-is
      // so a bundler cannot rewrite self-hosted paths into its module graph.
      await import(/* webpackIgnore: true */ /* @vite-ignore */ scriptUrl);
      if (!globalThis.WasmZooGhostscript) throw new Error("Ghostscript worker bridge did not initialize.");
      return globalThis.WasmZooGhostscript;
    }
    classicPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = scriptUrl;
      script.async = true;
      script.onload = () => globalThis.WasmZooGhostscript ? resolve(globalThis.WasmZooGhostscript) :
        reject(new Error("browser-ghostscript.js loaded without exposing WasmZooGhostscript."));
      script.onerror = () => reject(new Error("Failed to load Ghostscript runtime: " + scriptUrl));
      document.head.append(script);
    }).catch(error => { classicPromise = null; throw error; });
  }
  return classicPromise;
}

export function isSupported() {
  return typeof Worker !== "undefined" && typeof WebAssembly !== "undefined";
}

export async function load(options = {}) {
  if (options.profile !== undefined && options.profile !== packageInfo.defaultProfile) throw new RangeError("Unsupported Ghostscript profile.");
  if (!isSupported()) throw new GhostscriptError("GHOSTSCRIPT_LOAD", "Ghostscript requires a browser document or dedicated worker with Web Workers and WebAssembly.");
  try {
    // Production Next.js may emit root-relative asset paths and a file: module URL.
    const moduleUrl = import.meta.url;
    const base = moduleUrl.startsWith("file:") ? globalThis.document?.baseURI || globalThis.location?.href || moduleUrl : moduleUrl;
    const baseUrl = new URL(options.baseUrl || "./", base);
    if (!baseUrl.pathname.endsWith("/")) baseUrl.pathname += "/";
    const legacy = await ensureLegacy(baseUrl);
    const runner = legacy.loadHosted({
      baseUrl: baseUrl.href,
      // External launchers may still require raw wasmBinary bytes.
      precompile: options.precompile ?? !(options.baseUrl || options.coreJsUrl || options.wasmUrl),
      coreJsUrl: options.coreJsUrl ? new URL(options.coreJsUrl, baseUrl).href : undefined,
      wasmUrl: options.wasmUrl ? new URL(options.wasmUrl, baseUrl).href : undefined
    });
    await runner.load?.();
    return createRuntime(runner, packageInfo.defaultProfile);
  } catch (cause) {
    throw new GhostscriptError("GHOSTSCRIPT_LOAD", cause.message, { cause });
  }
}

export default Object.freeze({ API_VERSION, packageInfo, isSupported, load, GhostscriptError, GhostscriptExitError });
