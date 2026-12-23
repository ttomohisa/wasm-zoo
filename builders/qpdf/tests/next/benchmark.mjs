// Run from the installed Next.js fixture. An optional argument names an
// unpacked previous npm package to compare under the same local HTTP server.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";
import { load } from "@wasm-zoo/qpdf";
import { makePdf } from "./pdf-fixture.mjs";

async function measure(load, pdf) {
  const runtime = await load();
  const samples = [];
  try {
    const method = async () => {
      const start = performance.now();
      if (await runtime.pageCount(pdf) !== 1) throw new Error("Unexpected page count");
      return performance.now() - start;
    };
    for (let i = 0; i < 5; i++) await method();
    for (let i = 0; i < 51; i++) samples.push(await method());
    samples.sort((a, b) => a - b);
    return { medianMs: samples[25].toFixed(2), p95Ms: samples[48].toFixed(2) };
  } finally { runtime.dispose(); }
}

const roots = { current: path.dirname(fileURLToPath(import.meta.resolve("@wasm-zoo/qpdf"))) };
if (process.argv[2]) roots.previous = path.resolve(process.argv[2]);
const server = createServer(async (req, res) => {
  if (req.url === "/") return res.end("<!doctype html>");
  const [, version, file] = req.url.split("/");
  if (!Object.hasOwn(roots, version) || !["index.mjs", "browser-qpdf.js", "wasm-zoo.mjs",
    "qpdf-core.js", "qpdf-core.wasm"].includes(file)) return res.writeHead(404).end();
  try {
    const data = await readFile(path.join(roots[version], file));
    res.setHeader("Content-Type", file.endsWith(".wasm") ? "application/wasm" : "text/javascript");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
const browser = await chromium.launch();
try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const pdf = makePdf();
  const results = { ["Node " + process.version]: await measure(load, pdf) };
  for (const label of Object.keys(roots)) {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:" + server.address().port);
    await page.addScriptTag({ content: measure.toString() });
    results["Chromium " + label] = await page.evaluate(async ({ label, bytes }) => {
      const { load } = await import("/" + label + "/index.mjs");
      return window.measure(load, new Uint8Array(bytes));
    }, { label, bytes: [...pdf] });
    await page.close();
  }
  console.table(results);
} finally {
  await browser.close();
  server.close();
}
