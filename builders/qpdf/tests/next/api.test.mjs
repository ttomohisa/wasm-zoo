// Run once for each resolution condition. Keep this list independent of package
// generation so accidental export removals and spelling changes fail CI.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as api from "@wasm-zoo/qpdf";
import * as hosted from "@wasm-zoo/qpdf/self-hosted";

const operations = ["merge", "split", "extract", "repair", "encrypt", "decrypt", "linearize", "pageCount", "check"];
const common = ["API_VERSION", "packageInfo", "isSupported", "load", "QpdfError", "QpdfExitError"];

test("v1 package exports and runtime methods", async () => {
  const expected = [...common, "assets", "distributionProfile", ...operations];
  assert.deepEqual(Object.keys(api).sort(), [...expected, "default"].sort());
  assert.deepEqual(Object.keys(api.default).sort(), expected.sort());
  assert.deepEqual(Object.keys(hosted.default).sort(), [...common].sort());
  for (const key of expected) assert.equal(api.default[key], api[key]);
  assert.equal(api.API_VERSION, 1);
  assert.equal(api.packageInfo.apiVersion, 1);
  assert.equal(api.distributionProfile, "browser-full");
  assert.equal(api.QpdfError, hosted.QpdfError);
  assert.equal(api.QpdfExitError, hosted.QpdfExitError);
  assert.ok(Object.isFrozen(api.default));
  if (process.execArgv.includes("--conditions=browser")) {
    globalThis.document = { baseURI: "https://example.test/" };
    globalThis.Worker = class {};
    globalThis.WasmZooQpdf = { loadHosted: () => ({ dispose() {} }) };
  } else {
    const node = await import("@wasm-zoo/qpdf/node");
    assert.equal(node.default, api.default);
  }
  const runtime = await api.load();
  try {
    assert.equal(runtime.apiVersion, 1);
    assert.equal(runtime.profile, "browser-full");
    assert.ok(Object.isFrozen(runtime));
    for (const key of [...operations, "exec", "dispose"]) assert.equal(typeof runtime[key], "function", key);
  } finally {
    runtime.dispose();
  }
});
