// Install the tarball and pinned peers in a disposable copy of this fixture.
// No network access is needed during the measurements.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium, firefox, webkit } from "playwright";
import { load as loadQpdf } from "@wasm-zoo/qpdf";
import { postscript, scanPdf } from "./fixtures.mjs";

// Run just the on-disk File workloads in another engine. Keep the full
// comparison, the stress test and independent rendering check separate.
const fileOnly = process.argv[2] === "--local-file";
const engine = fileOnly ? process.argv[3] : "chromium";
const engines = { chromium, firefox, webkit };
if (!Object.hasOwn(engines, engine)) throw new Error("Expected --local-file chromium, firefox or webkit.");
const quick = process.argv.includes("--quick");
const warmups = quick ? 2 : 5;
const rounds = quick ? 1 : 2;
const runsPerRound = quick ? 4 : 20;
const contexts = fileOnly ? 1 : quick ? 2 : 12;
const sha256 = data => createHash("sha256").update(data).digest("hex");
const scan = scanPdf();
const large = scanPdf(16 * 1024 * 1024);
const book = scanPdf(0, 12);
const ps = postscript(8);
const assets = new Map([
  ["/", Buffer.from('<!doctype html><input type="file">')], ["/scan.pdf", scan], ["/large.pdf", large],
  ["/book.pdf", book], ["/pages.ps", ps]
]);
const packages = {};
const zooFiles = ["index.mjs", "wasm-zoo.mjs", "browser-ghostscript.js", "gs-core.js", "gs-core.wasm"];
for (const [key, spec, version, files] of [
  ["candidate", "@wasm-zoo/ghostscript", null, zooFiles],
  ["baseline", "gs-baseline", "0.7.3", zooFiles],
  ["okathira", "@okathira/ghostpdl-wasm", "1.1.0", ["dist/gs.js", "dist/gs.wasm"]],
  ["jspawn", "@jspawn/ghostscript-wasm", "0.0.2", ["gs.js", "gs.wasm"]]
]) {
  const root = new URL(key === "okathira" ? "../" : "./", import.meta.resolve(spec));
  const pkg = JSON.parse(await readFile(new URL("package.json", root)));
  if (version) assert.equal(pkg.version, version);
  if (files !== zooFiles) {
    assets.set("/" + key + "/peer-worker.js", await readFile(new URL("./peer-worker.js", import.meta.url)));
  }
  const scripts = [];
  for (const file of files) {
    const bytes = await readFile(new URL(file, root));
    assets.set("/" + key + "/" + file.split("/").pop(), bytes);
    if (file.endsWith("js")) scripts.push(bytes);
    if (file.endsWith(".wasm")) packages[key] = {
      name: pkg.name, version: pkg.version, wasmBytes: bytes.length,
      gzip9Bytes: gzipSync(bytes, { level: 9 }).length, sha256: sha256(bytes)
    };
  }
  packages[key].jsBytes = scripts.reduce((n, data) => n + data.length, 0);
  packages[key].jsGzip9Bytes = scripts.reduce((n, data) => n + gzipSync(data, { level: 9 }).length, 0);
}
const server = createServer((req, res) => {
  const data = assets.get(req.url);
  if (!data) return res.writeHead(404).end();
  const mime = req.url === "/" ? "text/html" : req.url.endsWith(".wasm") ? "application/wasm" :
    req.url.endsWith("js") ? "text/javascript" : "application/octet-stream";
  res.writeHead(200, { "Content-Type": mime, "Content-Length": data.length, "Cache-Control": "public, max-age=3600" }).end(data);
});

// Executed by Playwright in each isolated page. Prepare inputs before timing.
async function setup({ key, task }) {
  const bytes = async path => new Uint8Array(await (await fetch(path)).arrayBuffer());
  const pdf = await bytes("/scan.pdf");
  const ps = await bytes("/pages.ps");
  const large = task?.startsWith("blob") ? await (await fetch("/large.pdf")).blob() : null;
  const book = task?.startsWith("book") ? await (await fetch("/book.pdf")).blob() : null;
  const file = document.querySelector("input").files[0];
  const common = ["-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-dPDFSTOPONERROR"];
  const render = page => ["-r144", "-dTextAlphaBits=4", "-dGraphicsAlphaBits=4",
    "-dFirstPage=" + page, "-dLastPage=" + page];
  function job(device, ext, flags = [], data = pdf) {
    const input = data === ps ? "/input.ps" : "/input.pdf";
    const output = "/out." + ext;
    return {
      args: [...common, "-sDEVICE=" + device, ...flags, "-sOutputFile=" + output, input],
      files: [{ name: input, data }], outputs: [output], ext
    };
  }
  const count = data => ({
    args: [...common, "-dNODISPLAY", "--permit-file-read=/input.pdf",
      "-c", "(/input.pdf) (r) file runpdfbegin pdfpagecount = quit"],
    files: [{ name: "/input.pdf", data }], outputs: [], ext: "count"
  });
  const jobs = {
    png: job("png16m", "png", render(1)),
    jpeg: job("jpeg", "jpg", [...render(1), "-dJPEGQ=85"]),
    compress: job("pdfwrite", "pdf", ["-dPDFSETTINGS=/ebook"]),
    grayscale: job("pdfwrite", "pdf", ["-sColorConversionStrategy=Gray"]),
    raster: job("pdfimage24", "pdf", ["-r144"]),
    ps8: job("pdfwrite", "pdf", [], ps),
    toPs: job("ps2write", "ps"),
    text: job("txtwrite", "txt", ["-dTextFormat=3"]),
    blob: job("png16m", "png", render(1), large),
    blobCount: count(large),
    bookCount: count(book),
    bookPage: job("png16m", "png", render(12), book),
    bookCompress: job("pdfwrite", "pdf", ["-dPDFSETTINGS=/ebook"], book),
    fileCount: count(file),
    filePage: job("png16m", "png", render(64), file)
  };
  function peer() {
    const mounted = key === "jspawnMounted";
    const worker = new Worker("/" + (mounted ? "jspawn" : key) + "/peer-worker.js");
    return {
      exec(args, { files = [], outputs = [] } = {}) {
        return new Promise((resolve, reject) => {
          const copies = files.map(({ name, data }) => ({ name, data: data instanceof Blob ? data : data.slice() }));
          worker.onerror = event => reject(new Error(event.message));
          worker.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data);
          worker.postMessage({ args, files: copies, outputs, mounted }, copies.map(file => file.data.buffer).filter(Boolean));
        });
      }
    };
  }
  const before = performance.now();
  const gs = key === "candidate" || key === "baseline" ? await (await import("/" + key + "/index.mjs")).load() : peer();
  window.measure = async (task, start) => {
    const { args, files, outputs, ext } = jobs[task];
    const t = start ?? performance.now();
    const result = await gs.exec(args, { files, outputs });
    const ms = performance.now() - t;
    const pages = file ? 64 : book ? 12 : task === "ps8" ? 8 : 1;
    if (ext === "count") {
      if (result.exitCode !== 0 || result.stdout.trim() !== String(pages)) throw new Error(key + " returned the wrong page count");
      return { ms, bytes: 0 };
    }
    const data = result.files[0]?.data;
    if (result.exitCode !== 0 || !data?.length) throw new Error(key + " failed " + task);
    if (ext === "pdf") {
      if ((task === "compress" || task === "bookCompress") && data.length >= (book?.size ?? pdf.length)) {
        throw new Error("No compression on the RGB fixture");
      }
      await window.verifyPdf(data.toBase64(), pages);
    } else if (ext === "ps") {
      if (!new TextDecoder().decode(data.slice(0, 16)).startsWith("%!PS-Adobe")) throw new Error("Unexpected PostScript");
    } else if (ext === "txt") {
      if (!new TextDecoder().decode(data).includes("Zoo scan")) throw new Error("Missing text");
    } else {
      const bitmap = await createImageBitmap(new Blob([data]));
      const canvas = new OffscreenCanvas(1, 1);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, -240, -160);
      const [red, green, blue] = ctx.getImageData(0, 0, 1, 1).data;
      if (bitmap.width !== 480 || bitmap.height !== 320 || !(red > green && blue < 220) ||
          (task === "bookPage" && Math.abs(red - 208) > 5) ||
          (task === "filePage" && Math.abs(red - 112) > 5)) {
        throw new Error("Unexpected image dimensions or center pixel in " + key + "/" + task);
      }
      bitmap.close();
    }
    return { ms, bytes: data.length };
  };
  if (task) return;
  const first = await window.measure("png", before);
  const version = (await gs.exec(["--version"])).stdout.trim();
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(key + " returned no version: " + version);
  return { first, version, tasks: Object.keys(jobs) };
}

const browser = await engines[engine].launch();
const verifier = await loadQpdf();
const report = {
  ...(fileOnly && { engine }),
  browser: browser.version(), node: process.version, os: os.platform(), arch: os.arch(), cpu: os.cpus()[0].model,
  inputs: Object.fromEntries(Object.entries({ scan, large, book, ps }).map(([name, data]) =>
    [name, { bytes: data.length, sha256: sha256(data) }])),
  packages, variants: { jspawnMounted: "jspawn with the same Blob kept on WORKERFS for the block" },
  rounds, warmups, runsPerRound, samples: {}, results: []
};
const keys = Object.keys(packages);
const adapters = task => /^(blob|book|file)/.test(task) ? [...keys, "jspawnMounted"] : keys;
let directory;
// A balanced Latin square spreads order and first-order carryover effects.
// Use the reversed rotations too for the five-adapter Blob measurements.
function order(i, group = keys) {
  const n = group.length;
  const row = (n === 4 ? [0, 1, 3, 2] : [0, 1, 4, 2, 3]).map(j => group[(j + i) % n]);
  return n === 5 && Math.floor(i / n) % 2 ? row.reverse() : row;
}
async function openPage(key, task, capture) {
  const page = await browser.newPage();
  page.on("crash", () => console.error("Browser page crashed", key, task ?? "firstPng"));
  await page.exposeFunction("verifyPdf", async (data, expected) => {
    const pdf = Buffer.from(data, "base64");
    assert.equal((await verifier.check(pdf)).exitCode, 0);
    assert.equal(await verifier.pageCount(pdf), expected);
    capture?.(pdf);
  });
  await page.goto("http://127.0.0.1:" + server.address().port);
  if (task?.startsWith("file")) {
    await page.locator("input").setInputFiles(join(directory, "scan.pdf"));
  }
  const startup = await page.evaluate(setup, { key, task });
  return { page, startup };
}

function record(task, key, { ms, bytes }) {
  const row = report.samples[task] ??= {};
  const sample = row[key] ??= { outputBytes: bytes, ms: [] };
  sample.ms.push(Number(ms.toFixed(3)));
}
async function measure() {
  if (process.argv[2] === "--proofs") {
    const { compareRewrites } = await import("./rewrites.mjs");
    const outputs = {};
    for (const [task, input, pages] of [["compress", scan, 1], ["bookCompress", book, 12]]) {
      const files = new Map();
      // One copy per package. Both jspawn input modes use the same interpreter.
      for (const key of keys) {
        const { page } = await openPage(key, task, pdf => files.set(key, pdf));
        await page.evaluate(task => window.measure(task), task);
        await page.close();
      }
      assert.equal(files.size, keys.length);
      outputs[task] = compareRewrites(input, pages, files);
    }
    console.log(JSON.stringify(outputs, null, 2));
    return;
  }
  if (process.argv.includes("--stress")) {
    const { page } = await openPage("candidate");
    for (const task of ["png", "jpeg", "text"]) {
      for (let i = 0; i < 45; ++i) await page.evaluate(task => window.measure(task), task);
      console.log("[OK] 45 consecutive jobs", task);
    }
    await page.close();
    return;
  }
  let tasks;
  for (let i = 0; i < contexts; ++i) {
    for (const key of order(i)) {
      const { page, startup } = await openPage(key);
      packages[key].ghostscript = startup.version;
      tasks = fileOnly ? ["fileCount", "filePage"] : startup.tasks;
      if (!fileOnly) record("firstPng", key, startup.first);
      await page.close();
    }
  }
  console.log(fileOnly ? "[OK] Verified versions and PNG output in " + engine : "[OK] firstPng");
  // Browser File objects backed by the same local PDF as input-reads.mjs.
  // Keep fixture generation, writing and file selection outside the timer.
  directory = await mkdtemp(join(os.tmpdir(), "gs-bench-"));
  {
    const file = scanPdf(0, 64);
    report.inputs.file = { bytes: file.length, sha256: sha256(file) };
    await writeFile(join(directory, "scan.pdf"), file);
  }
  // Keep warm measurements independent across devices. All adapters start
  // each block in a new browser context and retain their worker for the block.
  for (const task of tasks) {
    const group = adapters(task);
    for (let round = 0; round < rounds; ++round) {
      const pages = {};
      for (const key of order(round, group)) pages[key] = (await openPage(key, task)).page;
      for (let i = 0; i < warmups + runsPerRound; ++i) {
        for (const key of order(round + i, group)) {
          const sample = await pages[key].evaluate(task => window.measure(task), task);
          if (i >= warmups) record(task, key, sample);
        }
      }
      for (const page of Object.values(pages)) await page.close();
      console.log("[OK]", task, round + 1, "/", rounds);
    }
  }
  for (const [task, byKey] of Object.entries(report.samples)) {
    for (const key of adapters(task)) {
      const times = [...byKey[key].ms].sort((a, b) => a - b);
      const n = times.length;
      const median = (times[n / 2 - 1] + times[n / 2]) / 2;
      report.results.push({ task, key, n, medianMs: +median.toFixed(3), p95Ms: times[Math.ceil(n * .95) - 1] });
    }
  }
  console.table(packages);
  console.table(report.results);
  const output = fileOnly ? "file-" + engine + (quick ? "-quick" : "") + ".json" :
    process.argv[2] === "--quick" ? "quick.json" : process.argv[2] || "comparison.json";
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
}

try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  await measure();
} finally {
  verifier.dispose();
  await browser.close();
  server.close();
  if (directory) await rm(directory, { recursive: true, force: true });
}
