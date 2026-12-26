import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import next from "next";
import { chromium } from "playwright";
import { isSupported, load } from "@wasm-zoo/ghostscript/self-hosted";

assert.equal(isSupported(), false);
await assert.rejects(load(), /browser document/);
const app = next({ dev: false });
const server = http.createServer(app.getRequestHandler());
let browser;
try {
  await app.prepare();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  browser = await chromium.launch({ executablePath: process.env.GHOSTSCRIPT_WASM_BROWSER });
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Run Ghostscript" }).click();
  await page.waitForFunction(() => document.querySelector("output")?.textContent !== "Ready");
  assert.equal(await page.locator("output").textContent(), "PASS");
  console.log("[OK] Next.js production prerender and Ghostscript browser rendering");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.close();
  await app.close();
}
