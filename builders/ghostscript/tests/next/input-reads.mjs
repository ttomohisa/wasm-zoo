// A separate diagnostic for the typed API. Count JS-visible File reads and
// observe Wasm memory growth without instrumenting the timing runs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { scanPdf } from "./fixtures.mjs";
import { checkLargeFiles } from "./large-files.mjs";

function instrument() {
  const reads = [];
  globalThis.reads = reads;
  function track(proto, name, getSize) {
    const read = proto[name];
    proto[name] = function (...args) {
      const result = read.apply(this, args);
      reads.push(getSize(this, result));
      return result;
    };
  }
  track(Blob.prototype, "arrayBuffer", blob => blob.size);
  if (typeof FileReaderSync === "function") {
    track(FileReaderSync.prototype, "readAsArrayBuffer", (_, result) => result.byteLength);
  }
  if (typeof document === "undefined") {
    let memory, initialWasmBytes;
    WebAssembly.Instance = new Proxy(WebAssembly.Instance, {
      construct(target, args) {
        const instance = Reflect.construct(target, args);
        memory = Object.values(instance.exports).find(value => value instanceof WebAssembly.Memory);
        initialWasmBytes = memory.buffer.byteLength;
        return instance;
      }
    });
    globalThis.takeMemory = () => {
      const finalWasmBytes = memory.buffer.byteLength;
      memory = undefined;
      return { initialWasmBytes, finalWasmBytes };
    };
  }
}
const takeReads = () => globalThis.reads.splice(0);

const root = new URL("./", import.meta.resolve("@wasm-zoo/ghostscript"));
const manifest = JSON.parse(await readFile(new URL("manifest.json", root)));
const assets = new Map([["/", Buffer.from('<!doctype html><input type="file">')]]);
for (const file of ["index.mjs", "wasm-zoo.mjs", "browser-ghostscript.js", "gs-core.js", "gs-core.wasm"]) {
  assets.set("/" + file, await readFile(new URL(file, root)));
}
const large = process.argv.includes("--large");
if (large) {
  const qpdf = new URL("./", import.meta.resolve("@wasm-zoo/qpdf"));
  for (const file of ["index.mjs", "wasm-zoo.mjs", "browser-qpdf.js", "qpdf-core.js", "qpdf-core.wasm"]) {
    assets.set("/qpdf/" + file, await readFile(new URL(file, qpdf)));
  }
}
let wasmRequests = 0;
const server = createServer((req, res) => {
  const bytes = assets.get(req.url);
  if (!bytes) return res.writeHead(404).end();
  // Also exercise the buffered compilation path on generic static hosts.
  if (req.url.endsWith(".wasm")) wasmRequests++;
  const mime = req.url === "/" ? "text/html" : req.url.endsWith(".wasm") ? "application/octet-stream" : "text/javascript";
  res.writeHead(200, { "Content-Type": mime, "Content-Length": bytes.length }).end(bytes);
});

const directory = await mkdtemp(join(tmpdir(), "gs-input-"));
let browser;
try {
  const pdf = scanPdf(0, 64);
  const file = join(directory, "book.pdf");
  await writeFile(file, pdf);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const engine = process.argv[2] || "chromium";
  browser = await ({ chromium, firefox, webkit })[engine].launch({
    executablePath: engine === "chromium" ? process.env.GHOSTSCRIPT_WASM_BROWSER : undefined
  });
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.locator("input").setInputFiles(file);
  await page.evaluate(async () => {
    const { load } = await import("/index.mjs");
    window.gs = await load();
    await gs.exec(["--version"]);
  });
  assert.equal(page.workers().length, 1);
  const [worker] = page.workers();
  await worker.evaluate(instrument);
  await page.evaluate(instrument);
  const results = [];
  for (const method of ["pageCount", "renderPage"]) {
    let expected;
    for (const inputMode of ["memfs", "auto"]) {
      const { mode, output } = await page.evaluate(async ({ method, inputMode }) => {
        const input = document.querySelector("input").files[0];
        let mode;
        const options = { inputMode, onInput: event => { mode = event.mode; }, timeoutMs: 60_000 };
        if (method === "pageCount") {
          const output = await gs.pageCount(input, options);
          if (output !== 64) throw new Error("Wrong page count");
          return { mode, output };
        }
        const png = await gs.renderPage(input, { ...options, page: 64, dpi: 144 });
        const view = new DataView(png.buffer, png.byteOffset);
        if (view.getUint32(16) !== 480 || view.getUint32(20) !== 320) throw new Error("Wrong PNG dimensions");
        const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", png));
        return { mode, output: Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("") };
      }, { method, inputMode });
      assert.equal(page.workers()[0], worker);
      const header = await page.evaluate(takeReads);
      const reads = await worker.evaluate(takeReads);
      const memory = await worker.evaluate(() => globalThis.takeMemory());
      assert.equal(memory.initialWasmBytes, manifest.runtime.initialMemory);
      assert.ok(memory.finalWasmBytes >= memory.initialWasmBytes);
      const sum = entries => entries.reduce((a, b) => a + b, 0);
      assert.deepEqual(header, [1028]);
      if (inputMode === "memfs") {
        assert.equal(mode, "memfs");
        assert.deepEqual(reads, [pdf.length]);
        expected = output;
      } else {
        assert.equal(mode, "workerfs");
        assert.equal(output, expected);
        assert.ok(reads.length > 0 && sum(reads) < pdf.length / 10);
      }
      results.push({ method, mode, headerBytes: sum(header), workerReads: reads.length,
        workerBytes: sum(reads), totalBytes: sum(header) + sum(reads), ...memory, output });
    }
  }
  assert.equal(wasmRequests, 1);
  await page.evaluate(() => gs.dispose());
  let largeRewrite;
  if (large) {
    // Reload without instrumentation for the release-sized input and output checks.
    await page.reload();
    const scan = join(directory, "scan.pdf");
    await writeFile(scan, scanPdf(0, 74));
    await page.locator("input").setInputFiles(scan);
    largeRewrite = await page.evaluate(checkLargeFiles);
  }
  console.log(JSON.stringify({ engine, version: browser.version(), inputBytes: pdf.length,
    wasmSha256: createHash("sha256").update(assets.get("/gs-core.wasm")).digest("hex"),
    sha256: createHash("sha256").update(pdf).digest("hex"), results, largeRewrite }, null, 2));
} finally {
  await browser?.close();
  server.close();
  await rm(directory, { recursive: true, force: true });
}
