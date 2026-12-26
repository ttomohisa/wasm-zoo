import assert from "node:assert/strict";
import { test } from "node:test";
import { createRuntime, createSharedOperations, GhostscriptError, GhostscriptExitError } from "../runtime/wasm-zoo.mjs";

const encode = text => new TextEncoder().encode(text);
const pdf = encode("%PDF-1.7\n%%EOF\n");
const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const image = (n, data = png) => ({ name: "/out/page-" + n + ".png", data });
const runtime = exec => createRuntime({ exec }, "browser-full");

test("helpers fix paths, enforce safer mode and forward execution controls only", async () => {
  const jobs = [];
  const gs = runtime(async (args, options) => {
    jobs.push({ args, options });
    return { exitCode: 0, files: [image(1)] };
  });
  const signal = new AbortController().signal;
  const blob = new Blob([pdf]);
  assert.equal(await gs.renderPage(blob, {
    page: 3, dpi: 96, timeoutMs: 3000, inputMode: "workerfs", signal,
    files: [], dirs: ["/override"], outputs: ["/override"], args: ["-dNOSAFER"]
  }), png);
  const [{ args, options }] = jobs;
  for (const flag of ["-dSAFER", "-dBATCH", "-dNOPAUSE", "-dFirstPage=3", "-dLastPage=3", "-r96", "-sDEVICE=png16m"]) {
    assert.ok(args.includes(flag), flag);
  }
  assert.ok(!args.includes("-dNOSAFER"));
  assert.deepEqual(options.files, [{ name: "/input.pdf", data: blob }]);
  assert.deepEqual(options.dirs, ["/out"]);
  assert.deepEqual(options.collectDirs, ["/out"]);
  assert.equal(options.timeoutMs, 3000);
  assert.equal(options.signal, signal);
  assert.equal(options.inputMode, "workerfs");
});

test("page outputs are numeric, ordered and checked before returning", async () => {
  const second = Uint8Array.of(...png, 2);
  const tenth = Uint8Array.of(...png, 10);
  const gs = runtime(async () => ({ files: [image(10, tenth), image(2, second)] }));
  assert.deepEqual(await gs.renderPages(pdf), [second, tenth]);
  for (const files of [[], [image(1, pdf)]]) {
    const empty = runtime(async () => ({ files }));
    await assert.rejects(empty.renderPage(pdf), { code: "GHOSTSCRIPT_OUTPUT" });
    await assert.rejects(empty.compressPdf(pdf), { code: "GHOSTSCRIPT_OUTPUT" });
  }
  await assert.rejects(runtime(async () => ({ stdout: "failed" })).pageCount(pdf), { code: "GHOSTSCRIPT_OUTPUT" });
});

test("invalid user options never reach the CLI", async () => {
  let commands = 0;
  const gs = runtime(async () => { commands++; });
  const invalid = [
    gs.renderPage(pdf, { page: 0 }), gs.renderPage(pdf, { dpi: 1.5 }),
    gs.renderPage(pdf, { format: "png -dNOSAFER" }), gs.renderPage(pdf, { dpi: Infinity }),
    gs.renderPage(pdf, { format: "jpeg", jpegQuality: 101 }), gs.renderPage(pdf, { jpegQuality: 50 }),
    gs.renderPages(pdf, { firstPage: 2, lastPage: 1 }), gs.renderPages(pdf, { firstPage: -1 }),
    gs.compressPdf(pdf, { preset: "ebook -dNOSAFER" }), gs.rasterizePdf(pdf, { dpi: 0 }),
    gs.postscriptToPdf("file.ps"), gs.pageCount(pdf, []), gs.renderPage(pdf, "2"),
    gs.exec(["bad\0arg"]), gs.exec([1]),
    gs.exec([], { files: [{ name: "/a", data: pdf }, { name: "/a", data: pdf }] }),
    gs.exec([], { outputs: [""] }), gs.exec([], { collectDirs: ["a\0b"] }),
    gs.exec([], { timeoutMs: -1 }), gs.exec([], { timeoutMs: 2147483648 }),
    gs.exec([], { inputMode: "disk" }), gs.exec([], { onLog: true }), gs.exec([], { signal: {} })
  ];
  await Promise.all(invalid.map(job => assert.rejects(job, error => error instanceof RangeError || error instanceof TypeError)));
  assert.equal(commands, 0);
});

test("the consumer retains logs, CLI failures and partial files", async () => {
  const files = [{ name: "/out.pdf", data: pdf }];
  const result = { exitCode: 1, files, stdout: "message\n", stderr: "diagnostic\n" };
  for (const exec of [async () => result, async () => { throw Object.assign(new Error("gs"), result); }]) {
    await assert.rejects(runtime(exec).exec([]), error => {
      assert.ok(error instanceof GhostscriptError && error instanceof GhostscriptExitError);
      assert.equal(error.code, "GHOSTSCRIPT_EXIT");
      for (const [key, value] of Object.entries(result)) assert.equal(error[key], value);
      return true;
    });
  }
  const gs = runtime(async (_, opts) => {
    opts.onLog({ stream: "stderr", message: "warning" });
    return { exitCode: 0, files };
  });
  const warnings = [];
  assert.equal((await gs.exec([], { onStderr: line => warnings.push(line) })).stderr, "warning\n");
  assert.deepEqual(warnings, ["warning"]);
});

test("pre-aborted and disposed calls do no work", async () => {
  let commands = 0;
  const gs = runtime(async () => { commands++; });
  await assert.rejects(gs.compressPdf(pdf, { signal: AbortSignal.abort() }), { code: "GHOSTSCRIPT_ABORTED" });
  gs.dispose();
  gs.dispose();
  await assert.rejects(gs.pageCount(pdf), { code: "GHOSTSCRIPT_DISPOSED" });
  assert.equal(commands, 0);
});

test("named helpers retry failed loads and share one runtime across concurrent calls", async () => {
  let loads = 0;
  const helpers = createSharedOperations(async () => {
    if (++loads === 1) throw new Error("network failure");
    return runtime(async () => ({ stdout: "2\n" }));
  });
  await assert.rejects(helpers.pageCount(pdf), /network failure/);
  assert.deepEqual(await Promise.all([helpers.pageCount(pdf), helpers.pageCount(pdf)]), [2, 2]);
  assert.equal(await helpers.pageCount(pdf), 2);
  assert.equal(loads, 2);
});

test("named helpers validate before loading and can cancel separately during a shared load", async () => {
  let loads = 0, ready, commands = 0;
  const helpers = createSharedOperations(() => {
    loads++;
    return new Promise(resolve => { ready = resolve; });
  });
  await assert.rejects(helpers.renderPage("path.pdf"), TypeError);
  await assert.rejects(helpers.pageCount(pdf, { signal: AbortSignal.abort() }), { code: "GHOSTSCRIPT_ABORTED" });
  assert.equal(loads, 0);
  const controller = new AbortController();
  const cancelled = helpers.pageCount(pdf, { signal: controller.signal });
  const remaining = helpers.pageCount(pdf);
  controller.abort();
  await assert.rejects(cancelled, { code: "GHOSTSCRIPT_ABORTED", name: "AbortError" });
  assert.equal(loads, 1);
  ready(runtime(async () => { commands++; return { stdout: "3\n" }; }));
  assert.equal(await remaining, 3);
  assert.equal(commands, 1);
});

test("helpers reject empty or non-PDF documents and respect offsets, including the end of the header window", async () => {
  let jobs = 0;
  const gs = runtime(async () => { jobs++; return { stdout: "1\n" }; });
  const invalid = { code: "GHOSTSCRIPT_INPUT" };
  await assert.rejects(gs.compressPdf(new Uint8Array()), invalid);
  await assert.rejects(gs.postscriptToPdf(new Blob()), invalid);
  await assert.rejects(gs.renderPage(new Blob(["  \n"])), invalid);
  await assert.rejects(gs.extractText(new Blob([" ".repeat(1024), pdf])), invalid);
  await assert.rejects(gs.compressPdf(encode("%PDF-1.7\nshowpage").subarray(9)), invalid);
  assert.equal(jobs, 0);
  assert.equal(await gs.pageCount(new Blob([" ".repeat(1023), pdf])), 1);
  assert.equal(await gs.pageCount(encode("1234%PDF-1.7").subarray(4)), 1);
  assert.equal(jobs, 2);
});

test("a late download failure cannot evict a newer shared runtime", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let loads = 0, disposals = 0, rejectExpired;
  const helpers = createSharedOperations(async () => {
    if (++loads === 1) return new Promise((_, reject) => { rejectExpired = reject; });
    return createRuntime({
      exec: async () => ({ stdout: "5\n" }),
      dispose: () => { disposals++; }
    }, "browser-full");
  });
  const controller = new AbortController();
  const cancelled = helpers.pageCount(pdf, { signal: controller.signal });
  controller.abort();
  await assert.rejects(cancelled, { code: "GHOSTSCRIPT_ABORTED" });
  t.mock.timers.tick(30_000);
  assert.equal(await helpers.pageCount(pdf), 5);
  rejectExpired(new Error("late network failure"));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(await helpers.pageCount(pdf), 5);
  assert.equal(loads, 2);
  t.mock.timers.tick(30_000);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(disposals, 1);
  assert.equal(await helpers.pageCount(pdf), 5);
  assert.equal(loads, 3);
});
