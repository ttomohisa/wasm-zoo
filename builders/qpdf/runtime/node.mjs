// The npm "node" condition keeps Node built-ins out of browser bundles.
import { readFile } from "node:fs/promises";
import { URL as NodeURL } from "node:url";
import { Worker } from "node:worker_threads";
import bridge from "./browser-qpdf.js";
import { API_VERSION, packageInfo as browserInfo, createRuntime, QpdfError, QpdfExitError } from "./wasm-zoo.mjs";

export { API_VERSION, QpdfError, QpdfExitError };
export const packageInfo = Object.freeze({
  ...browserInfo,
  requires: Object.freeze(["Node.js 20+", "WebAssembly", "worker_threads"])
});
export const distributionProfile = packageInfo.defaultProfile;
// Keep Node's filesystem URLs separate from the browser entry's bundler assets.
const moduleUrl = import.meta.url;
export const assets = Object.freeze({
  coreJsUrl: new NodeURL("./qpdf-core.js", moduleUrl).href,
  wasmUrl: new NodeURL("./qpdf-core.wasm", moduleUrl).href
});

export function isSupported() {
  return Number(process.versions.node.split(".")[0]) >= 20 &&
    typeof WebAssembly !== "undefined" && typeof Worker === "function";
}

const platform = {
  readWasm: url => readFile(new URL(url)),
  createWorker(source) {
    // Only the package's static worker program is executable. CLI arguments,
    // paths and file bytes are always structured-cloned via postMessage.
    const worker = new Worker(source, { eval: true, execArgv: [] });
    const port = {
      postMessage: (message, transfer) => worker.postMessage(message, transfer),
      ref: () => worker.ref(),
      unref: () => worker.unref(),
      terminate() {
        port.onerror = port.onmessage = null;
        void worker.terminate();
      }
    };
    worker.on("message", data => port.onmessage?.({ data }));
    worker.on("error", error => port.onerror?.({ error }));
    worker.on("exit", code => port.onerror?.({ message: "QPDF worker exited unexpectedly (" + code + ")" }));
    return port;
  }
};

export async function load(options = {}) {
  if (!isSupported()) throw new QpdfError("QPDF_LOAD", "QPDF requires Node.js 20+ with WebAssembly and worker_threads.");
  if (options.profile !== undefined && options.profile !== distributionProfile) throw new RangeError("Unsupported QPDF profile.");
  const baseUrl = new NodeURL(options.baseUrl || "./", moduleUrl);
  if (!baseUrl.pathname.endsWith("/")) baseUrl.pathname += "/";
  const runner = new bridge.QpdfRunner({ ...options, baseUrl }, platform);
  if (![runner.coreJsUrl, runner.wasmUrl].every(url => url.startsWith("file:"))) {
    throw new TypeError("Node.js QPDF assets require local file: URLs.");
  }
  try { await runner.load(); }
  catch (cause) { throw new QpdfError("QPDF_LOAD", cause.message, { cause }); }
  return createRuntime(runner, distributionProfile);
}

// Named helpers share the bundled runtime. An idle worker is unreferenced
// and expires automatically, so a one-line script can exit immediately.
let shared;
function operation(name) {
  return async (...args) => {
    shared ??= load().catch(error => { shared = undefined; throw error; });
    return (await shared)[name](...args);
  };
}
export const merge = operation("merge");
export const split = operation("split");
export const extract = operation("extract");
export const repair = operation("repair");
export const encrypt = operation("encrypt");
export const decrypt = operation("decrypt");
export const linearize = operation("linearize");
export const pageCount = operation("pageCount");
export const check = operation("check");

export default Object.freeze({
  API_VERSION, packageInfo, isSupported, distributionProfile, assets, load, QpdfError, QpdfExitError,
  merge, split, extract, repair, encrypt, decrypt, linearize, pageCount, check
});
