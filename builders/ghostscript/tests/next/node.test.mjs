import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { check, extract, pageCount as countWithQpdf } from "@wasm-zoo/qpdf";
import api, * as gs from "@wasm-zoo/ghostscript";
import * as nodeEntry from "@wasm-zoo/ghostscript/node";
import * as hosted from "@wasm-zoo/ghostscript/self-hosted";
import { postscript, scanPdf } from "./fixtures.mjs";
import { japaneseProof } from "./japanese.mjs";

const helpers = ["renderPage", "renderPages", "compressPdf", "grayscalePdf", "rasterizePdf",
  "postscriptToPdf", "pdfToPostscript", "extractText", "pageCount"];
const width = bytes => new DataView(bytes.buffer, bytes.byteOffset).getUint32(16);
const text = bytes => new TextDecoder().decode(bytes);

async function verify(pdf, pages) {
  assert.equal((await check(pdf)).exitCode, 0);
  assert.equal(await countWithQpdf(pdf), pages);
}

test("package, node and self-hosted contracts", async t => {
  assert.equal(api, nodeEntry.default);
  assert.equal(api.isSupported(), true);
  assert.equal(hosted.isSupported(), false);
  assert.equal(gs.GhostscriptError, hosted.GhostscriptError);
  assert.equal(gs.GhostscriptExitError, hosted.GhostscriptExitError);
  const runtime = await gs.load();
  t.after(() => runtime.dispose());
  for (const name of helpers) {
    assert.equal(typeof runtime[name], "function", name);
    assert.equal(typeof gs[name], "function", name);
    assert.equal(gs[name], api[name]);
  }
  const lines = [];
  const version = await runtime.exec(["--version"], { onStdout: line => lines.push(line) });
  assert.match(version.stdout, /^\d+\.\d+\.\d+/);
  assert.equal(lines[0], version.stdout.trim());
  await assert.rejects(gs.load({ wasmUrl: "https://example.invalid/mock.wasm" }), /file:/);
  await assert.rejects(gs.load({ wasmUrl: "./missing.wasm" }), { code: "GHOSTSCRIPT_LOAD" });
});

test("the tarball preserves the license inventory and embedded resource notices", async () => {
  const dir = new URL("./THIRD-PARTY-LICENSES/", import.meta.resolve("@wasm-zoo/ghostscript"));
  const read = name => readFile(new URL(name, dir), "utf8");
  for (const path of (await read("INDEX.txt")).trim().split(/\r?\n/)) {
    assert.ok((await read(path.replace(/[ /]/g, "_"))).length, path);
  }
  assert.match(await read("doc_COPYING"), /GNU AFFERO GENERAL PUBLIC LICENSE/);
  assert.match(await read("jpeg_README"), /Independent JPEG Group/);
  assert.match(await read("freetype_docs_FTL.TXT"), /FreeType Project LICENSE/);
  assert.match(await read("DroidSansFallback.NOTICE"), /Apache License/);
  assert.match(await read("ACKNOWLEDGMENTS.txt"), /Independent JPEG Group/);
  const cmaps = await read("Resource_CMap-NOTICES.txt");
  assert.match(cmaps, /90ms-RKSJ-H/);
  assert.match(cmaps, /Adobe Systems Incorporated/);
  assert.match(cmaps, /Redistribution and use in source and binary forms/);
});

test("real PostScript, numeric page order, ranges and output formats", async () => {
  const bytes = postscript(12);
  const pool = Buffer.concat([Buffer.from("prefix"), bytes, Buffer.from("suffix")]);
  const input = pool.subarray(6, -6);
  const inputs = [];
  const pdf = await gs.postscriptToPdf(input, { onInput: event => inputs.push(event) });
  assert.deepEqual(inputs, [{ name: "/input.ps", size: bytes.length, mode: "memfs" }]);
  assert.deepEqual(input, bytes);
  assert.equal(pool.subarray(-6).toString(), "suffix");
  await verify(pdf, 12);
  assert.equal(await gs.pageCount(new Blob([pdf])), 12);
  const pages = await gs.renderPages(pdf, { dpi: 72, firstPage: 2, lastPage: 11 });
  assert.deepEqual(pages.map(width), Array.from({ length: 10 }, (_, i) => i + 241));
  assert.equal(width(await api.renderPage(pdf.buffer, { page: 2, dpi: 144 })), 482);
  await assert.rejects(gs.renderPage(pdf, { page: 13 }), { code: "GHOSTSCRIPT_OUTPUT" });
  for (const [format, header] of [["bmp", [66, 77]], ["jpeg", [255, 216, 255]], ["tiff", [73, 73, 42, 0]]]) {
    const data = await gs.renderPage(pdf, { format, dpi: 96 });
    assert.deepEqual([...data.slice(0, header.length)], header);
  }
  const eps = new Blob(["%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 144 72\n0 0 144 72 rectfill\nshowpage\n"]);
  const cropped = await gs.postscriptToPdf(eps, { epsCrop: true });
  assert.equal(width(await gs.renderPage(cropped, { dpi: 72 })), 144);
});

test("QPDF selection feeds ordered images to Ghostscript", async () => {
  const pdf = await gs.postscriptToPdf(postscript(6));
  const covers = await extract(new File([pdf], "book.pdf"), { pages: "z,1" });
  const images = await gs.renderPages(covers, { dpi: 72, timeoutMs: 30_000 });
  assert.deepEqual(images.map(width), [245, 240]);
});

test("Japanese PostScript preserves the text and renders the expected glyphs", async t => {
  const runtime = await gs.load();
  t.after(() => runtime.dispose());
  const pdf = await japaneseProof(runtime);
  await verify(pdf, 1);
  assert.equal((await runtime.extractText(pdf)).trim(), "日本語の表示確認");
  // Correct text extraction alone cannot detect a mismatched CID font.
  // Check the three bars, sides and two white counters of 日 at 144 dpi.
  const bmp = Buffer.from(await runtime.renderPage(pdf, { format: "bmp", dpi: 144 }));
  assert.equal(bmp.readUInt32LE(18), 500);
  assert.equal(bmp.readUInt32LE(22), 168);
  const black = (x, y) => bmp[bmp.readUInt32LE(10) + 3 * ((167 - y) * 500 + x)] < 128;
  for (const y of [89, 105, 122]) assert.ok(black(52, y));
  for (const y of [96, 114]) assert.ok(black(38, y) && !black(52, y) && black(66, y));
});

test("rewrite, image downsampling, grayscale, text, rasterization and PS round trip", async () => {
  const input = scanPdf();
  const small = await gs.compressPdf(input, { preset: "screen" });
  assert.ok(small.byteLength < input.byteLength);
  const gray = await gs.grayscalePdf(small);
  assert.match(await gs.extractText(gray), /Zoo scan/);
  // Sample a pixel well away from the text in the 24-bit BMP.
  const bmp = Buffer.from(await gs.renderPage(gray, { format: "bmp", dpi: 72 }));
  const pixel = bmp.readUInt32LE(10) + 80 * 240 * 3 + 120 * 3;
  assert.equal(bmp[pixel], bmp[pixel + 1]);
  assert.equal(bmp[pixel], bmp[pixel + 2]);
  assert.ok(bmp[pixel] > 0 && bmp[pixel] < 255);
  const raster = await gs.rasterizePdf(small, { dpi: 72 });
  assert.equal((await gs.extractText(raster)).trim(), "");
  const ps = await gs.pdfToPostscript(gray);
  assert.match(text(ps.slice(0, 20)), /^%!PS-Adobe/);
  for (const pdf of [small, gray, raster, await gs.postscriptToPdf(ps)]) await verify(pdf, 1);
});

test("isolation, concurrency, timeouts, cancellation and diagnostics", async t => {
  const runtime = await gs.load();
  t.after(() => runtime.dispose());
  const pdf = await runtime.postscriptToPdf(postscript(2));
  const cli = ["-q", "-dBATCH", "-dNOPAUSE", "-sDEVICE=pdfwrite", "-sOutputFile=/out.pdf", "/input.ps"];
  await assert.rejects(runtime.exec(cli), error => {
    assert.ok(error instanceof gs.GhostscriptExitError && error instanceof gs.GhostscriptError);
    assert.equal(error.code, "GHOSTSCRIPT_EXIT");
    assert.notEqual(error.exitCode, 0);
    assert.match(error.stdout + error.stderr, /input.ps/);
    assert.ok(Array.isArray(error.files));
    return true;
  });
  const blob = new Blob([pdf]);
  await assert.rejects(runtime.pageCount(blob, { inputMode: "workerfs" }), /WORKERFS/);
  assert.deepEqual(await Promise.all([runtime.pageCount(pdf), runtime.pageCount(scanPdf())]), [2, 1]);
  const busy = ["-dSAFER", "-dBATCH", "-dNODISPLAY", "-c", "{} loop"];
  await assert.rejects(runtime.exec(busy, { timeoutMs: 25 }), { name: "TimeoutError", code: "GHOSTSCRIPT_TIMEOUT" });
  const controller = new AbortController();
  const cancelled = runtime.exec(busy, {
    files: [{ name: "/input.pdf", data: pdf }], signal: controller.signal,
    onInput: () => controller.abort(), timeoutMs: 10_000
  });
  await assert.rejects(cancelled, { name: "AbortError", code: "GHOSTSCRIPT_ABORTED" });
  assert.equal(await runtime.pageCount(blob), 2);
  await assert.rejects(runtime.pageCount(blob, {
    onInput() { throw new Error("Input callback failed"); }
  }), { code: "GHOSTSCRIPT_RUNTIME", message: "Input callback failed" });
  assert.equal(await runtime.pageCount(pdf), 2);
  runtime.dispose();
  runtime.dispose();
  await assert.rejects(runtime.pageCount(pdf), { code: "GHOSTSCRIPT_DISPOSED" });
});

test("an idle named helper lets Node exit", () => {
  const code = 'import { postscriptToPdf } from "@wasm-zoo/ghostscript";' +
    'console.log((await postscriptToPdf(new Blob(["%!PS\\nshowpage\\n"]))).length);';
  const result = execFileSync(process.execPath, ["--input-type=module", "-e", code], {
    cwd: new URL("./", import.meta.url), timeout: 10_000, encoding: "utf8"
  });
  assert.ok(Number(result) > 100);
});

test("corrupt input and partial CLI output remain distinguishable", async () => {
  await assert.rejects(gs.compressPdf(Buffer.alloc(0)), { code: "GHOSTSCRIPT_INPUT" });
  await assert.rejects(gs.compressPdf(Buffer.from("%PDF-1.7\n1 0 obj\n<< /Missing >>")), { code: "GHOSTSCRIPT_EXIT" });
  const runtime = await gs.load();
  try {
    await assert.rejects(runtime.exec([
      "-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=png16m",
      "-sOutputFile=/out/image-%d.png", "/valid.ps", "/missing.ps"
    ], {
      files: [{ name: "/valid.ps", data: postscript() }], dirs: ["/out"], collectDirs: ["/out"]
    }), error => {
      assert.equal(error.code, "GHOSTSCRIPT_EXIT");
      assert.match(error.stdout + error.stderr, /missing.ps/);
      assert.equal(width(error.files[0].data), 240);
      return true;
    });
    assert.equal(await runtime.pageCount(scanPdf()), 1);
  } finally {
    runtime.dispose();
  }
});
