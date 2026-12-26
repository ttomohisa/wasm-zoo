// Exercise the actual tarball under both Node.js and browser export conditions.
// Keep names independent of the generator so omissions fail the build.
import assert from "node:assert/strict";
import { test } from "node:test";
import gs, * as api from "@wasm-zoo/ghostscript";
import hosted, * as selfHosted from "@wasm-zoo/ghostscript/self-hosted";

const operations = [
  "renderPage", "renderPages", "compressPdf", "grayscalePdf", "rasterizePdf",
  "postscriptToPdf", "pdfToPostscript", "extractText", "pageCount"
];
const common = ["API_VERSION", "packageInfo", "isSupported", "load", "GhostscriptError", "GhostscriptExitError"];

test("v1 package exports, error identity and runtime methods", async t => {
  const expected = [...common, "assets", "distributionProfile", ...operations];
  assert.deepEqual(Object.keys(api).sort(), [...expected, "default"].sort());
  assert.deepEqual(Object.keys(gs).sort(), expected.sort());
  assert.deepEqual(Object.keys(hosted).sort(), [...common].sort());
  for (const name of expected) assert.equal(api[name], gs[name], name);
  for (const name of common) assert.equal(selfHosted[name], hosted[name], name);
  assert.ok(Object.isFrozen(gs) && Object.isFrozen(hosted));
  assert.equal(gs.API_VERSION, 1);
  assert.equal(gs.packageInfo.apiVersion, 1);
  assert.equal(gs.distributionProfile, "browser-full");
  assert.equal(gs.GhostscriptError, hosted.GhostscriptError);
  assert.equal(gs.GhostscriptExitError, hosted.GhostscriptExitError);

  if (process.execArgv.includes("--conditions=browser")) {
    assert.match(import.meta.resolve("@wasm-zoo/ghostscript"), /\/index\.mjs$/);
    // This only checks module resolution. Playwright runs the real browser worker.
    assert.notEqual(gs.load, (await import("@wasm-zoo/ghostscript/node")).load);
    return;
  }
  const node = await import("@wasm-zoo/ghostscript/node");
  assert.equal(node.default, gs);
  const runtime = await gs.load();
  t.after(() => runtime.dispose());
  assert.ok(Object.isFrozen(runtime));
  assert.equal(runtime.apiVersion, 1);
  assert.equal(runtime.profile, "browser-full");
  for (const name of [...operations, "exec", "dispose"]) assert.equal(typeof runtime[name], "function", name);
});
