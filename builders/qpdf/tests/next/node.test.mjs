import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import qpdf, { load, pageCount, merge, split, check, extract, repair, encrypt, decrypt, linearize } from "@wasm-zoo/qpdf";
import * as nodeEntry from "@wasm-zoo/qpdf/node";
import { makePdf } from "./pdf-fixture.mjs";

test("v1 errors keep CLI diagnostics and stable codes", async t => {
  const runtime = await load();
  t.after(() => runtime.dispose());
  const { QpdfError, QpdfExitError } = nodeEntry;
  await assert.rejects(runtime.exec(["--check", "/missing.pdf"]), error => {
    assert.ok(error instanceof QpdfError && error instanceof QpdfExitError);
    assert.equal(error.code, "QPDF_EXIT");
    assert.equal(error.exitCode, 2);
    assert.equal(typeof error.stdout, "string");
    assert.ok(error.stderr.length);
    assert.deepEqual(error.files, []);
    return true;
  });
  await assert.rejects(load({ wasmUrl: new URL("./missing.wasm", import.meta.url) }), { code: "QPDF_LOAD" });
  await assert.rejects(runtime.pageCount(new Blob([makePdf()]), { inputMode: "workerfs" }), { code: "QPDF_RUNTIME" });
  const damaged = Buffer.from(makePdf().toString().replace("1 0 obj", "%1234\n1 0 obj"));
  const warnings = await runtime.check(damaged);
  assert.equal(warnings.exitCode, 3);
  assert.match(warnings.stderr, /WARNING/);
  runtime.dispose();
  runtime.dispose();
  await assert.rejects(runtime.pageCount(makePdf()), { code: "QPDF_DISPOSED" });
});

test("Node entry, pooled Buffer slices, Blobs and all nine PDF helpers", async () => {
  assert.equal(qpdf.isSupported(), true);
  assert.equal(nodeEntry.pageCount, pageCount);
  const bytes = makePdf();
  const pool = Buffer.concat([Buffer.from("prefix"), bytes, Buffer.from("suffix")]);
  const view = pool.subarray(6, -6);
  const inputs = [];
  const result = await merge([view, new Blob([bytes])], { onInput: event => inputs.push(event) });
  assert.deepEqual(inputs.map(i => [i.size, i.mode]), [[bytes.length, "memfs"], [bytes.length, "memfs"]]);
  assert.deepEqual(view, bytes);
  assert.equal(pool.subarray(-6).toString(), "suffix");
  assert.equal(await pageCount(result), 2);
  assert.equal((await split(result)).length, 2);
  assert.equal(await pageCount(await extract(result, { pages: [2] })), 1);
  const fixed = await repair(result);
  assert.deepEqual(fixed.warnings, []);
  const protectedPdf = await encrypt(await linearize(fixed.data), { password: "secret" });
  await assert.rejects(decrypt(protectedPdf, { password: "bad" }), { exitCode: 2 });
  const plain = await decrypt(protectedPdf, { password: "secret" });
  assert.equal((await check(plain)).exitCode, 0);
  assert.equal(await pageCount(plain), 2);
});

test("CLI isolation, logs, concurrent operations and error recovery", async t => {
  const runtime = await load();
  t.after(() => runtime.dispose());
  const lines = [];
  const version = await runtime.exec(["--version"], { onStdout: line => lines.push(line) });
  assert.match(version.stdout, /qpdf version/);
  assert.ok(lines[0].includes("qpdf version"));
  const empty = await runtime.exec(["--empty", "/test.pdf"], { outputs: ["/test.pdf"] });
  await assert.rejects(runtime.exec(["--check", "/test.pdf"]), { exitCode: 2 });
  const input = makePdf();
  assert.deepEqual(await Promise.all([runtime.pageCount(input), runtime.pageCount(empty.files[0].data)]), [1, 0]);
  await assert.rejects(runtime.pageCount(new Blob([input]), { inputMode: "workerfs" }), /WORKERFS/);
  await assert.rejects(runtime.pageCount(input, { inputMode: "invalid" }), /inputMode/);
  assert.equal(await runtime.pageCount(input), 1);
  runtime.dispose();
  await assert.rejects(runtime.pageCount(input), /disposed/);
});

test("cold worker timeout and retry, local assets only", async t => {
  await assert.rejects(load({ wasmUrl: "https://example.invalid/test.wasm" }), /file:/);
  const runtime = await load();
  t.after(() => runtime.dispose());
  await assert.rejects(runtime.exec(["--version"], { timeoutMs: 1 }), { name: "TimeoutError", code: "QPDF_TIMEOUT" });
  assert.equal(await runtime.pageCount(makePdf()), 1);
});

test("idle named helper worker does not keep a CLI process alive", () => {
  const script = 'import {pageCount} from "@wasm-zoo/qpdf"; console.log(await pageCount(Buffer.from(' +
    JSON.stringify(makePdf().toString()) + ')));';
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: new URL("./", import.meta.url), timeout: 10000, encoding: "utf8"
  });
  assert.equal(out.trim(), "1");
});
