// Selected by the npm "node" condition. Keep Node built-ins out of browser bundles.
import { readFile } from "node:fs/promises";
import { URL as NodeURL } from "node:url";
import { Worker } from "node:worker_threads";
import bridge from "./browser-ghostscript.js";
import {
  API_VERSION, packageInfo as browserInfo, createRuntime, createSharedOperations, GhostscriptError, GhostscriptExitError
} from "./wasm-zoo.mjs";

export { API_VERSION, GhostscriptError, GhostscriptExitError };
export const packageInfo = Object.freeze({
  ...browserInfo, requires: Object.freeze(["Node.js 20+", "WebAssembly", "worker_threads"])
});
export const distributionProfile = packageInfo.defaultProfile;
const moduleUrl = import.meta.url;
export const assets = Object.freeze({
  coreJsUrl: new NodeURL("./gs-core.js", moduleUrl).href,
  wasmUrl: new NodeURL("./gs-core.wasm", moduleUrl).href
});

export function isSupported() {
  return Number(process.versions.node.split(".")[0]) >= 20 &&
    typeof WebAssembly !== "undefined" && typeof Worker === "function";
}

const platform = {
  async readWasm(url) {
    return WebAssembly.compile(await readFile(new NodeURL(url)));
  },
  createWorker(source) {
    // The evaluated program is static. Files and arguments travel via postMessage.
    const thread = new Worker(source, { eval: true, execArgv: [] });
    const worker = {
      postMessage: (message, transfer) => thread.postMessage(message, transfer),
      ref: () => thread.ref(),
      unref: () => thread.unref(),
      terminate() {
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        void thread.terminate();
      }
    };
    thread.on("message", data => worker.onmessage?.({ data }));
    thread.on("messageerror", error => worker.onmessageerror?.({ error }));
    thread.on("error", error => worker.onerror?.({ error }));
    thread.on("exit", code => worker.onerror?.({ message: "Ghostscript worker exited unexpectedly (" + code + ")" }));
    return worker;
  }
};

export async function load(options = {}) {
  if (!isSupported()) throw new GhostscriptError("GHOSTSCRIPT_LOAD", "Ghostscript requires Node.js 20+.");
  if (options.profile !== undefined && options.profile !== distributionProfile) throw new RangeError("Unsupported Ghostscript profile.");
  const baseUrl = new NodeURL(options.baseUrl || "./", moduleUrl);
  if (!baseUrl.pathname.endsWith("/")) baseUrl.pathname += "/";
  const runner = new bridge.GhostscriptRunner({ ...options, baseUrl }, platform);
  if (![runner.coreJsUrl, runner.wasmUrl].every(url => url.startsWith("file:"))) {
    throw new TypeError("Node.js Ghostscript assets require local file: URLs.");
  }
  try { await runner.load(); }
  catch (cause) { throw new GhostscriptError("GHOSTSCRIPT_LOAD", cause.message, { cause }); }
  return createRuntime(runner, distributionProfile);
}

export const {
  renderPage, renderPages, compressPdf, grayscalePdf, rasterizePdf, postscriptToPdf, pdfToPostscript, extractText, pageCount
} = createSharedOperations(load);

export default Object.freeze({
  API_VERSION, packageInfo, isSupported, distributionProfile, assets, load, GhostscriptError, GhostscriptExitError,
  renderPage, renderPages, compressPdf, grayscalePdf, rasterizePdf, postscriptToPdf, pdfToPostscript, extractText, pageCount
});
