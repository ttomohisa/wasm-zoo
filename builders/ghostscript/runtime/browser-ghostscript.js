/* WASM Zoo Ghostscript. Classic browser entry and shared worker bridge. */
(() => {
  "use strict";
  const WORKER_SOURCE = String.raw`
    "use strict";
    const nodePort = typeof importScripts === "undefined" ? require("node:worker_threads").parentPort : null;
    const port = nodePort || self;
    let factory, binary, compiled;
    const mountRoot = "/.gs-" + crypto.getRandomValues(new Uint32Array(2)).join("-");

    async function instantiate(job, print, printErr) {
      if (!factory) {
        if (nodePort) factory = require(require("node:url").fileURLToPath(job.coreJsUrl));
        else {
          importScripts(job.coreJsUrl);
          factory = self.createGhostscriptCore;
        }
        if (typeof factory !== "function") throw new Error("createGhostscriptCore factory was not found.");
        if (job.wasm instanceof WebAssembly.Module) compiled = job.wasm;
        else binary = new Uint8Array(job.wasm);
      }
      // Keep the compiled code, never the interpreter or filesystem. Older
      // self-hosted launchers ignore instantiateWasm and use wasmBinary.
      return factory({
        print, printErr, thisProgram: "gs", wasmBinary: binary,
        instantiateWasm(imports, receive) {
          compiled ??= new WebAssembly.Module(binary);
          binary = undefined;
          const instance = new WebAssembly.Instance(compiled, imports);
          receive(instance, compiled);
          return instance.exports;
        }
      });
    }

    // Ghostscript requests small consecutive blocks. Each WORKERFS miss
    // performs a synchronous Blob read. Coalesce them in one bounded window
    // per job, including when the CLI seeks across several input documents.
    function readAhead(WORKERFS) {
      const ops = WORKERFS.stream_ops;
      if (typeof ops?.read !== "function") return;
      const read = ops.read;
      const cache = new Uint8Array(512 * 1024);
      let node, start, end;
      ops.read = function(stream, buffer, offset, length, position) {
        const size = stream.node.size;
        const count = Math.min(length, size - position);
        if (count <= 0) return 0;
        if (count >= cache.length) return read.call(this, stream, buffer, offset, count, position);
        if (node !== stream.node || position < start || position + count > end) {
          // PDF object lookups jump between offsets. Start with a small
          // read and expand the window only when the stream continues.
          const sequential = node === stream.node && position >= start && position <= end;
          const span = sequential ? cache.length : Math.max(count, 8 * 1024);
          const n = read.call(this, stream, cache, 0, span, position);
          node = stream.node;
          start = position;
          end = position + n;
        }
        const copied = Math.min(count, end - position);
        buffer.set(cache.subarray(position - start, position - start + copied), offset);
        return copied;
      };
    }

    async function stage({ FS, WORKERFS }, { args, files, dirs, inputMode, reportInputs }) {
      for (const dir of dirs) FS.mkdirTree(dir);
      const mounted = [];
      const available = WORKERFS && typeof FileReaderSync === "function";
      // A single full-document rewrite or text pass usually visits every
      // page. For moderate inputs an async copy avoids repeated sync I/O.
      const wholeDocument = files.length === 1 &&
        args.some(arg => /^-sDEVICE=(pdfwrite|ps2write|pdfimage24|txtwrite)$/.test(arg)) &&
        !args.some(arg => /^-[ds](FirstPage|LastPage|PageList)(=|$)/.test(arg));
      const threshold = (wholeDocument ? 32 : 8) * 1024 * 1024;
      for (const { name, data } of files) {
        const parent = name.lastIndexOf("/");
        if (parent > 0) FS.mkdirTree(name.slice(0, parent));
        const blob = data instanceof Blob;
        const size = blob ? data.size : data.byteLength;
        const mount = blob && (inputMode === "workerfs" ||
          (inputMode === "auto" && available && size >= threshold));
        if (mount) {
          if (!available) throw new Error("WORKERFS requires a compatible Ghostscript core and FileReaderSync.");
          mounted.push({ name: String(mounted.length), data, path: name });
        } else {
          const bytes = new Uint8Array(blob ? await data.arrayBuffer() : data);
          FS.writeFile(name, bytes, { canOwn: true });
        }
        if (reportInputs) port.postMessage({ type: "input", name, size, mode: mount ? "workerfs" : "memfs" });
      }
      if (mounted.length) {
        // Use private mount names so original File names may repeat and user
        // directories can still receive writable MEMFS outputs.
        readAhead(WORKERFS);
        FS.mkdir(mountRoot);
        FS.mount(WORKERFS, { blobs: mounted }, mountRoot);
        for (const file of mounted) FS.symlink(mountRoot + "/" + file.name, file.path);
      }
      files.length = 0;
    }

    function collect(FS, { outputs, collectDirs }) {
      const names = new Set(outputs);
      function walk(dir) {
        if (!FS.analyzePath(dir).exists) return;
        for (const entry of FS.readdir(dir)) {
          if (entry === "." || entry === "..") continue;
          const path = dir.replace(/\/$/, "") + "/" + entry;
          if (path === mountRoot) continue;
          const { mode } = FS.lstat(path);
          if (FS.isDir(mode)) walk(path);
          else if (FS.isFile(mode)) names.add(path);
        }
      }
      for (const dir of collectDirs) walk(dir);
      const files = [];
      for (const name of names) {
        if (!FS.analyzePath(name).exists) continue;
        // readFile returns independent bytes. Transfer that allocation once.
        files.push({ name, data: FS.readFile(name) });
      }
      return files;
    }

    async function execute(job) {
      const stdout = [], stderr = [];
      function log(stream, message) {
        (stream === "stdout" ? stdout : stderr).push(message);
        if (job.reportLogs) port.postMessage({ type: "log", stream, message });
      }
      let core, exitCode, failure, files = [];
      try {
        core = await instantiate(job, m => log("stdout", m), m => log("stderr", m));
        await stage(core, job);
        try { exitCode = core.callMain(job.args) ?? 0; }
        catch (error) {
          if (!Number.isInteger(error?.status)) throw error;
          exitCode = error.status;
        }
      } catch (error) {
        failure = error;
      }
      // Also preserve any requested files that were written before a failure.
      if (core && !(failure instanceof RangeError)) {
        try { files = collect(core.FS, job); }
        catch (error) { failure ??= error; }
      }
      const joined = lines => lines.length ? lines.join("\n") + "\n" : "";
      port.postMessage({
        type: "done", exitCode, stdout: joined(stdout), stderr: joined(stderr), files,
        error: failure ? failure.message || String(failure) : undefined
      }, files.map(file => file.data.buffer));
    }
    if (nodePort) nodePort.on("message", execute);
    else self.onmessage = event => execute(event.data);
  `;

  function copyInput({ name, data }) {
    if (!name) throw new TypeError("Every input needs a virtual path.");
    if (data instanceof Blob) return { name, data };
    // Buffer.slice aliases its pool in Node. Copy only the selected view.
    if (ArrayBuffer.isView(data)) {
      return { name, data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice().buffer };
    }
    if (data instanceof ArrayBuffer) return { name, data: data.slice(0) };
    throw new TypeError("Expected a File, Blob, ArrayBuffer or typed array.");
  }

  const browser = {
    async readWasm(url, precompile) {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to load Ghostscript WASM: " + response.status);
      if (!precompile) return response.arrayBuffer();
      // Send a shareable module, including to concurrent and replacement
      // workers. Hosts with a generic MIME type still work without a refetch.
      if (WebAssembly.compileStreaming && response.headers.get("content-type") === "application/wasm") {
        return WebAssembly.compileStreaming(response);
      }
      return WebAssembly.compile(await response.arrayBuffer());
    },
    createWorker(source) {
      const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      try { return new Worker(url); }
      finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
    }
  };

  class GhostscriptRunner {
    constructor({ baseUrl, coreJsUrl, wasmUrl, precompile }, platform = browser) {
      this.capturesOutput = true;
      this.platform = platform;
      const base = platform === browser ? globalThis.document?.baseURI || globalThis.location?.href : undefined;
      this.baseUrl = new URL(baseUrl, base);
      this.coreJsUrl = new URL(coreJsUrl || "gs-core.js", this.baseUrl).href;
      this.wasmUrl = new URL(wasmUrl || "gs-core.wasm", this.baseUrl).href;
      this.precompile = precompile;
      this.disposed = false;
      this.idle = null;
    }

    async load() {
      if (this.disposed) throw new Error("Ghostscript runner has been disposed.");
      this.wasm ??= this.platform.readWasm(this.wasmUrl, this.precompile).catch(error => {
        this.wasm = null;
        throw error;
      });
      return this.wasm;
    }

    dropIdle() {
      clearTimeout(this.expiry);
      this.idle?.terminate();
      this.idle = null;
    }

    release(worker) {
      if (this.disposed || this.idle) return worker.terminate();
      this.idle = worker;
      worker.onerror = () => { if (this.idle === worker) this.dropIdle(); };
      worker.unref?.();
      this.expiry = setTimeout(() => this.dropIdle(), 30000);
      this.expiry.unref?.();
    }

    async exec(args = [], options = {}) {
      if (!Array.isArray(args)) throw new TypeError("args must be an array of CLI arguments.");
      const { inputMode = "auto", timeoutMs = 0, signal, onInput, onLog, dirs = [], outputs = [], collectDirs = [] } = options;
      if (!["auto", "memfs", "workerfs"].includes(inputMode)) throw new TypeError("Invalid inputMode.");
      const wasm = await this.load();
      if (this.disposed) throw new Error("Ghostscript runner has been disposed.");
      if (signal?.aborted) throw new DOMException("Ghostscript job was cancelled.", "AbortError");
      const files = (options.files || []).map(copyInput);
      const transfer = files.map(file => file.data).filter(data => data instanceof ArrayBuffer);
      // Take the idle worker exclusively. Concurrent calls use separate workers.
      const firstJob = !this.idle;
      const worker = this.idle || this.platform.createWorker(WORKER_SOURCE);
      this.idle = null;
      clearTimeout(this.expiry);
      worker.ref?.();
      return new Promise((resolve, reject) => {
        let timer, settled = false;
        const abort = () => finish(new DOMException("Ghostscript job was cancelled.", "AbortError"));
        const finish = (error, result) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          signal?.removeEventListener("abort", abort);
          worker.onmessage = worker.onerror = worker.onmessageerror = null;
          if (!result) {
            worker.terminate();
            reject(error);
          } else {
            this.release(worker);
            resolve(result);
          }
        };
        if (timeoutMs > 0) timer = setTimeout(() => {
          finish(new DOMException("Ghostscript CLI timed out after " + timeoutMs + " ms", "TimeoutError"));
        }, timeoutMs);
        worker.onmessage = ({ data }) => {
          try {
            if (data.type === "log") return onLog({ stream: data.stream, message: data.message });
            if (data.type === "input") return onInput({ name: data.name, size: data.size, mode: data.mode });
            const { exitCode, stdout, stderr, files, error } = data;
            if (error) return finish(Object.assign(new Error(error), { stdout, stderr, files }));
            const result = { exitCode, stdout, stderr, files };
            if (exitCode !== 0) {
              const detail = (stdout + stderr).trim().slice(-4000);
              const message = "Ghostscript CLI exited with code " + exitCode + (detail ? "\n" + detail : "");
              return finish(Object.assign(new Error(message), result));
            }
            finish(null, result);
          } catch (error) { finish(error); }
        };
        worker.onmessageerror = worker.onerror = event => {
          finish(event.error || new Error(event.message || "Ghostscript worker failed."));
        };
        try {
          signal?.addEventListener("abort", abort, { once: true });
          worker.postMessage({
            coreJsUrl: this.coreJsUrl, wasm: firstJob ? wasm : undefined, args, files, dirs, outputs, collectDirs, inputMode,
            reportInputs: typeof onInput === "function", reportLogs: typeof onLog === "function"
          }, transfer);
        } catch (error) { finish(error); }
      });
    }

    dispose() {
      this.disposed = true;
      this.dropIdle();
      this.wasm = null;
    }
  }

  if (typeof module === "object" && module.exports) module.exports = { GhostscriptRunner };
  if (typeof window !== "undefined" || typeof WorkerGlobalScope !== "undefined") {
    globalThis.WasmZooGhostscript = Object.freeze({
      loadHosted: config => new GhostscriptRunner(config),
      isSupported: () => typeof Worker !== "undefined" && typeof WebAssembly !== "undefined"
    });
  }
})();
