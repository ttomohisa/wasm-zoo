// From a disposable fixture with the development tarball installed, serve
// the repository's Playground against the actual packaged browser files.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { scanPdf } from "./fixtures.mjs";

const [site, engine = "chromium"] = process.argv.slice(2);
if (!site) throw new Error("Pass the repository site directory as the first argument.");
const root = new URL("./", import.meta.resolve("@wasm-zoo/ghostscript"));
const manifest = JSON.parse(await readFile(new URL("manifest.json", root)));
const base = "/assets/ghostscript/" + manifest.upstream.version + "/browser-full/";
const route = "/ghostscript-playground/";
const routes = new Map();
for (const file of ["index.html", "app.js", "playground.css", "sample.ps"]) {
  routes.set(route + (file === "index.html" ? "" : file), join(site, "ghostscript-playground", file));
}
for (const file of ["styles.css", "playground.css", "catalog.json"]) routes.set("/" + file, join(site, file));
for (const file of ["manifest.json", "index.mjs", "wasm-zoo.mjs", "browser-ghostscript.js", "gs-core.js", "gs-core.wasm"]) {
  routes.set(base + file, new URL(file, root));
}

const types = {
  css: "text/css", js: "text/javascript", mjs: "text/javascript", json: "application/json",
  ps: "application/postscript", wasm: "application/wasm"
};
const server = createServer(async (request, response) => {
  const file = routes.get(request.url);
  if (!file) return response.writeHead(404).end();
  try {
    const data = await readFile(file);
    response.writeHead(200, { "Content-Type": types[request.url.split(".").pop()] || "text/html" }).end(data);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
});

let browser;
try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const channel = { chromium, firefox, webkit }[engine];
  browser = await channel.launch({ executablePath: engine === "chromium" ? process.env.GHOSTSCRIPT_WASM_BROWSER : undefined });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const wait = () => page.locator("#sample:enabled").waitFor();
  await page.goto("http://127.0.0.1:" + server.address().port + route);
  await wait();
  await page.locator("#sample").click();
  await wait();
  await page.waitForFunction(() => document.querySelector("#preview img")?.naturalWidth > 0);
  assert.equal(await page.locator(".download-button").count(), 2);
  assert.match(await page.locator("#example-code").innerText(), /renderPage/);

  // A dedicated module worker has no window or document. Exercise both
  // browser entry points and the job worker each one creates.
  for (const entry of ["index.mjs", "wasm-zoo.mjs"]) {
    const count = await page.evaluate(async path => {
      const src = 'import { load } from ' + JSON.stringify(new URL(path, location.href).href) + ';' +
        'self.onmessage = async ({ data }) => {' +
        '  try { const gs = await load(); self.postMessage(await gs.pageCount(data)); gs.dispose(); }' +
        '  catch (error) { self.postMessage(String(error)); }' +
        '};';
      const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      const worker = new Worker(url, { type: "module" });
      try {
        return await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error("Nested worker timed out")), 30_000);
          worker.onmessage = event => { clearTimeout(timer); resolve(event.data); };
          worker.onerror = event => { clearTimeout(timer); reject(new Error(event.message)); };
          worker.postMessage(document.querySelector("#input-file").files[0]);
        });
      } finally {
        worker.terminate();
        URL.revokeObjectURL(url);
      }
    }, base + entry);
    assert.equal(count, 1, entry + " in a dedicated worker returned " + count);
  }

  await page.setViewportSize({ width: 390, height: 840 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.locator("[data-preset=text]").click();
  assert.match(await page.locator("#example-code").innerText(), /extractText/);
  await page.locator("#run").click();
  await wait();
  assert.match(await page.locator("#preview pre").innerText(), /Color and type/);
  // A rejected promise and a worker close event can both precede the
  // actual stop. Hold a lock until the interpreter's worker goes away.
  const [idle] = page.workers();
  await idle.evaluate(() => new Promise((held, reject) => {
    navigator.locks.request("gs-running", () => {
      held();
      return new Promise(() => {});
    }).catch(reject);
  }));
  await page.locator("#args").fill('-q -dSAFER -dNODISPLAY -dBATCH -c "(STARTED) = flush {} loop"');
  assert.equal(await page.locator("#example").isVisible(), false);
  await page.locator("#run").click();
  await page.locator("#log .stdout", { hasText: "STARTED" }).waitFor();
  assert.equal(await page.evaluate(() => navigator.locks.request("gs-running",
    { ifAvailable: true }, lock => Boolean(lock))), false);
  await page.getByRole("button", { name: "Cancel" }).click();
  await wait();
  assert.match(await page.locator("#log").innerText(), /Cancelled/);
  assert.equal(await page.evaluate(() => navigator.locks.request("gs-running",
    { signal: AbortSignal.timeout(5000) }, () => true).catch(() => false)),
    true, "Cancelled PostScript worker still owns its lock");
  await page.locator("#load-core").click();
  await page.getByRole("button", { name: "Load Ghostscript", exact: true }).waitFor();
  await page.locator("[data-preset=jpeg]").click();
  await page.locator("#run").click();
  await wait();
  assert.equal(await page.locator(".download-button").count(), 1);
  // A real multi-page PDF exercises sparse input and page selection. Count
  // explicitly so choosing a file alone never executes a document.
  const file = page.locator("#input-file");
  const number = page.getByRole("spinbutton", { name: "Page", exact: true });
  const count = page.getByRole("button", { name: "Count pages" });
  const last = page.getByRole("button", { name: "View last page" });
  const book = { name: "six pages (test).pdf", mimeType: "application/pdf", buffer: scanPdf(0, 6) };
  await file.setInputFiles(book);
  assert.equal(await number.isVisible(), true, "No page picker for an image preset");
  assert.equal(await page.locator(".download-button").count(), 0);
  assert.equal(await number.inputValue(), "1");
  assert.equal(await page.locator("#page-total").textContent(), "");
  await count.click();
  await wait();
  assert.equal(await page.locator("#page-total").innerText(), "of 6");
  assert.match(await page.locator("#example-code").innerText(), /pageCount\(file\)/);
  assert.match(await page.locator("#log").innerText(), /through WORKERFS/);
  await page.locator("[data-preset=render]").click();
  await last.click();
  await wait();
  assert.equal(await number.inputValue(), "6");
  assert.match(await page.locator("#example-code").innerText(), /page: 6,/);
  assert.match(await page.locator("#args").inputValue(), /-dFirstPage=6 -dLastPage=6\b/);
  const red = await page.locator("#preview img").evaluate(async image => {
    await image.decode();
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.drawImage(image, -Math.floor(image.naturalWidth / 2), -Math.floor(image.naturalHeight / 2));
    return ctx.getImageData(0, 0, 1, 1).data[0];
  });
  assert.ok(Math.abs(red - 160) < 5, "Expected the pixels of page 6, got red=" + red);
  await number.fill("7");
  assert.equal(await number.evaluate(field => field.checkValidity()), false);
  assert.equal(await page.locator("#example").isVisible(), false);
  await number.fill("2");
  await page.locator("[data-preset=jpeg]").click();
  assert.match(await page.locator("#example-code").innerText(), /page: 2,.*jpeg/);
  assert.match(await page.locator("#args").inputValue(), /-dFirstPage=2 -dLastPage=2\b/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await file.setInputFiles({ ...book, name: "new.pdf", buffer: scanPdf() });
  assert.equal(await number.inputValue(), "1");
  assert.equal(await page.locator("#page-total").textContent(), "");
  await last.click();
  await wait();
  assert.equal(await page.locator("#page-total").innerText(), "of 1");
  assert.equal(await page.locator(".download-button").count(), 1);
  await page.locator("#args").fill("--version");
  assert.equal(await number.isVisible(), false);
  assert.equal(await page.locator("#log .error").count(), 0);
  assert.deepEqual(errors, []);
  console.log("[OK]", engine, "sample, downloads, nested workers, mobile layout, snippets, text, cancellation, reload and page navigation");
} finally {
  await browser?.close();
  server.close();
}
