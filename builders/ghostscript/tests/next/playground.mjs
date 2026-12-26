// From a disposable fixture with the development tarball installed, serve
// the repository's Playground against the actual packaged browser files.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { chromium, firefox, webkit } from "playwright";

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
for (const file of ["manifest.json", "wasm-zoo.mjs", "browser-ghostscript.js", "gs-core.js", "gs-core.wasm"]) {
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

  await page.setViewportSize({ width: 390, height: 840 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.locator("[data-preset=text]").click();
  assert.match(await page.locator("#example-code").innerText(), /extractText/);
  await page.locator("#run").click();
  await wait();
  assert.match(await page.locator("#preview pre").innerText(), /Color and type/);
  await page.locator("#args").fill('-q -dSAFER -dNODISPLAY -dBATCH -c "{} loop"');
  assert.equal(await page.locator("#example").isVisible(), false);
  await page.locator("#run").click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await wait();
  assert.match(await page.locator("#log").innerText(), /Cancelled/);
  await page.locator("#load-core").click();
  await page.getByRole("button", { name: "Load Ghostscript", exact: true }).waitFor();
  await page.locator("[data-preset=jpeg]").click();
  await page.locator("#run").click();
  await wait();
  assert.equal(await page.locator(".download-button").count(), 1);
  assert.equal(await page.locator("#log .error").count(), 0);
  assert.deepEqual(errors, []);
  console.log("[OK]", engine, "sample, downloads, mobile layout, snippets, text, cancellation and reload");
} finally {
  await browser?.close();
  server.close();
}
