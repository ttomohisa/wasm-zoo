// Run in the disposable Next fixture after installing both packages.
// Only loopback assets are served. All PDFs are generated locally.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import os from "node:os";
import assert from "node:assert/strict";
import { makePdf } from "./pdf-fixture.mjs";

const zoo = new URL("./", import.meta.resolve("@wasm-zoo/qpdf"));
const peer = new URL("../", import.meta.resolve("@neslinesli93/qpdf-wasm"));
const assets = new Map([["/", Buffer.from("<!doctype html>")],
  ["/peer/worker.js", await readFile(new URL("./peer-worker.js", import.meta.url))]]);
const packages = {};
for (const [key, root, names] of [
  ["zoo", zoo, ["index.mjs", "browser-qpdf.js", "wasm-zoo.mjs", "qpdf-core.js", "qpdf-core.wasm"]],
  ["peer", peer, ["dist/qpdf.js", "dist/qpdf.wasm"]]
]) {
  const { name, version } = JSON.parse(await readFile(new URL("package.json", root)));
  if (key === "peer") assert.equal(version, "0.3.1");
  for (const file of names) {
    const data = await readFile(new URL(file, root));
    assets.set("/" + key + "/" + file.split("/").pop(), data);
    if (file.endsWith(".wasm")) packages[key] = {
      name, version, wasmBytes: data.length, gzip9Bytes: gzipSync(data, { level: 9 }).length,
      sha256: createHash("sha256").update(data).digest("hex")
    };
  }
}
const server = createServer((req, res) => {
  const data = assets.get(req.url);
  if (!data) return res.writeHead(404).end();
  res.setHeader("Content-Type", req.url === "/" ? "text/html" :
    req.url.endsWith(".wasm") ? "application/wasm" : "text/javascript");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.end(data);
});

// Runs in a fresh browser context. Each implementation owns one reusable worker.
async function setup({ key, bytes }) {
  const pdf = new Uint8Array(bytes);
  const input = { name: "/in.pdf", data: pdf };
  const cases = {
    pageCount: [["--show-npages", input.name], [input], [], 1],
    check: [["--check", input.name], [input], [], 1],
    linearize: [[input.name, "--linearize", "/out.pdf"], [input], ["/out.pdf"], 1],
    merge: [["--empty", "--pages", input.name, "1-z", "/b.pdf", "1-z", "--", "/out.pdf"],
      [input, { name: "/b.pdf", data: pdf }], ["/out.pdf"], 2]
  };
  async function loadPeer() {
    const worker = new Worker("/peer/worker.js");
    return {
      exec(args, { files, outputs }) {
        const copies = files.map(({ name, data }) => ({ name, data: data instanceof Blob ? data : data.slice() }));
        return new Promise((resolve, reject) => {
          worker.onerror = event => reject(new Error(event.message));
          worker.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data);
          worker.postMessage({ args, files: copies, outputs }, copies.map(file => file.data.buffer).filter(Boolean));
        });
      }
    };
  }
  const start = performance.now();
  const runtime = key === "zoo" ? await (await import("/zoo/index.mjs")).load() : await loadPeer();
  async function exec(args, files = [], outputs = []) {
    const r = await runtime.exec(args, { files, outputs });
    if (r.exitCode !== 0) throw new Error(key + " " + args + " returned " + r.exitCode + " " + r.stderr);
    return r;
  }
  window.run = async name => {
    const [args, files, outputs, count] = cases[name];
    const t = performance.now();
    const r = await exec(args, files, outputs);
    const duration = performance.now() - t;
    if (name.startsWith("pageCount") && r.stdout.trim() !== String(count)) throw new Error(key + " page count mismatch: " + JSON.stringify(r));
    if (outputs.length) {
      const data = r.files[0].data;
      const header = new TextDecoder().decode(data.subarray(0, 512));
      if (!header.startsWith("%PDF-") || (name === "linearize" && !header.includes("/Linearized"))) {
        throw new Error("Unexpected output for " + name);
      }
      // Exclude validation from timing, but check every output before accepting the sample.
      const file = [{ name: "/verify.pdf", data }];
      await exec(["--check", "/verify.pdf"], file);
      const checked = await exec(["--show-npages", "/verify.pdf"], file);
      if (checked.stdout.trim() !== String(count)) throw new Error("Invalid output page count");
    }
    return duration;
  };
  await window.run("pageCount");
  const first = performance.now() - start;
  const version = (await exec(["--version"])).stdout.split("\n")[0];
  window.addCases = many => {
    const data = new Uint8Array(many);
    cases.merge512 = [cases.merge[0], [{ name: "/in.pdf", data }, { name: "/b.pdf", data }], ["/out.pdf"], 512];
    const text = new TextDecoder().decode(pdf);
    const pos = text.indexOf("xref");
    const padding = 16 * 1024 * 1024;
    const blob = new Blob([text.slice(0, pos), new Uint8Array(padding).fill(32),
      text.slice(pos).replace(/startxref\n\d+/, "startxref\n" + (pos + padding))]);
    cases.pageCount16MiB = [["--show-npages", "/large/in.pdf"], [{ name: "/large/in.pdf", data: blob }], [], 1];
    return blob.size;
  };
  return { first, version };
}

const browser = await chromium.launch();
const bytes = [...makePdf()];
const summary = { browser: browser.version(), os: os.platform(), arch: os.arch(), cpu: os.cpus()[0].model,
  node: process.version, inputBytes: bytes.length, packages, warmups: 5, samples: {} };
const order = i => i % 2 ? ["peer", "zoo"] : ["zoo", "peer"];
const pages = {};
const sample = (name, key, value) => {
  const bucket = summary.samples[name] ??= { zoo: [], peer: [] };
  bucket[key].push(Number(value.toFixed(3)));
};
try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  for (let i = 0; i < 10; ++i) {
    for (const key of order(i)) {
      const page = await browser.newPage();
      await page.goto("http://127.0.0.1:" + server.address().port);
      const { first, version } = await page.evaluate(setup, { key, bytes });
      packages[key].qpdf = version;
      sample("firstPageCount", key, first);
      if (i < 9) await page.close();
      else pages[key] = page;
    }
  }
  const many = [...makePdf(256)];
  summary.multiPageBytes = many.length;
  for (const page of Object.values(pages)) {
    summary.largeBlobBytes = await page.evaluate(bytes => window.addCases(bytes), many);
  }
  for (const name of ["pageCount", "check", "linearize", "merge", "merge512", "pageCount16MiB"]) {
    for (let i = -summary.warmups; i < 40; i++) {
      for (const key of order(i)) {
        const duration = await pages[key].evaluate(name => window.run(name), name);
        if (i >= 0) sample(name, key, duration);
      }
    }
  }
  const results = [];
  for (const [task, byKey] of Object.entries(summary.samples)) {
    for (const [key, raw] of Object.entries(byKey)) {
      const times = [...raw].sort((a, b) => a - b);
      const n = times.length;
      const median = (times[n / 2 - 1] + times[n / 2]) / 2;
      results.push({ task, key, n, medianMs: +median.toFixed(3), p95Ms: times[Math.ceil(n * .95) - 1] });
    }
  }
  console.table(packages);
  console.table(results);
  await writeFile(process.argv[2] || "comparison.json", JSON.stringify({ ...summary, results }, null, 2) + "\n");
} finally {
  await browser.close();
  server.close();
}
