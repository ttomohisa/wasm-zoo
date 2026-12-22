import assert from "node:assert/strict";
import { test } from "node:test";
import * as api from "@wasm-zoo/qpdf";
import hosted from "@wasm-zoo/qpdf/self-hosted";

// Exercise the installed ESM wrappers without fetching a binary in Node.
globalThis.document = { baseURI: "https://example.test/" };
globalThis.Worker = class {};
const pdf = new Uint8Array([1, 2, 3]);

function mockRunner(t, exec) {
  const runner = { exec: t.mock.fn(exec), dispose: t.mock.fn() };
  globalThis.WasmZooQpdf = { loadHosted: () => runner };
  return runner;
}

test("one-shot exports forward controls and dispose on success and failure", async t => {
  const runner = mockRunner(t, async (args, options) => {
    assert.equal(options.timeoutMs, 500);
    assert.deepEqual(options.outputs, ["/output.pdf"]);
    assert.deepEqual(options.files.map(file => file.data), [pdf, pdf]);
    options.onLog({ stream: "stderr", message: "warning" });
    return { exitCode: 3, files: [{ name: "/output.pdf", data: pdf }] };
  });
  const lines = [];
  const result = await api.merge([pdf, pdf], {
    timeoutMs: 500, outputs: ["/wrong"], onStderr: line => lines.push(line)
  });
  assert.equal(result, pdf);
  assert.deepEqual(lines, ["warning"]);
  assert.equal(runner.dispose.mock.callCount(), 1);
  runner.exec.mock.mockImplementation(async () => { throw Object.assign(new Error("bad PDF"), { exitCode: 2 }); });
  await assert.rejects(api.default.repair(pdf), { exitCode: 2 });
  assert.equal(runner.dispose.mock.callCount(), 2);
});

test("bad inputs and weak or invalid passwords never reach the CLI", async t => {
  const runner = mockRunner(t, async () => assert.fail("unexpected CLI call"));
  const runtime = await hosted.load({ baseUrl: "/vendor/" });
  await assert.rejects(runtime.merge([]), TypeError);
  await assert.rejects(runtime.merge([pdf, "file.pdf"]), TypeError);
  await assert.rejects(runtime.extract(pdf, { pages: " " }), TypeError);
  await assert.rejects(runtime.extract(pdf, { pages: [] }), RangeError);
  await assert.rejects(runtime.extract(pdf, { pages: [1, 0] }), RangeError);
  await assert.rejects(runtime.split(pdf, { pagesPerFile: 1.5 }), RangeError);
  await assert.rejects(runtime.encrypt(pdf, { password: "" }), TypeError);
  await assert.rejects(runtime.encrypt(pdf, { password: "abc\0def" }), TypeError);
  await assert.rejects(runtime.encrypt(pdf, { password: "字".repeat(43) }), RangeError);
  await assert.rejects(runtime.encrypt(pdf, { password: "a", ownerPassword: "a" }), RangeError);
  await assert.rejects(runtime.encrypt(pdf, { password: "a", bits: 40 }), RangeError);
  await assert.rejects(runtime.decrypt(pdf), TypeError);
  assert.equal(runner.exec.mock.callCount(), 0);
  runtime.dispose();
});

test("self-hosted runtime reuses the runner and sorts split output by first page", async t => {
  const runner = mockRunner(t, async () => ({
    files: [
      { name: "/parts/10-12.pdf", data: new Uint8Array([10]) },
      { name: "/parts/2-3.pdf", data: new Uint8Array([2]) }
    ]
  }));
  const runtime = await hosted.load({ baseUrl: "/vendor/" });
  const parts = await runtime.split(pdf);
  assert.deepEqual(parts.map(bytes => bytes[0]), [2, 10]);
  runner.exec.mock.mockImplementation(async () => ({ files: [] }));
  await assert.rejects(runtime.linearize(pdf), /no PDF output/);
  await assert.rejects(runtime.split(pdf), /no split pages/);
  await assert.rejects(runtime.pageCount(pdf), /invalid page count/);
  assert.equal(runner.dispose.mock.callCount(), 0);
  runtime.dispose();
  await assert.rejects(runtime.repair(pdf), /disposed/);
  assert.equal(runner.dispose.mock.callCount(), 1);
});
