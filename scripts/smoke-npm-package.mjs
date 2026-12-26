import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { root, readJson } from "./lib.mjs";
import { assessThreadedRuntime } from "./threaded-browser-capabilities.mjs";

const VITE_VERSION = "8.2.2";
const PLAYWRIGHT_VERSION = "1.63.0";
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";

const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i];
  const value = process.argv[i + 1];
  if (!key?.startsWith("--") || value == null) throw new Error(`Invalid argument near ${key || "<end>"}`);
  args[key.slice(2)] = value;
}
const slug = args.slug || process.env.WASM_ZOO_NPM_SLUG;
if (!slug) throw new Error("Missing --slug <package>");
const selectedBrowser = args.browser || process.env.WASM_ZOO_NPM_BROWSER || "chromium";
if (!["chromium", "firefox", "webkit"].includes(selectedBrowser)) {
  throw new Error(`Unsupported --browser: ${selectedBrowser}`);
}
const onUnsupported = args["on-unsupported"] || "error";
if (!["error", "record"].includes(onUnsupported)) throw new Error(`Invalid --on-unsupported: ${onUnsupported}`);
if (selectedBrowser === "chromium" && onUnsupported === "record") {
  throw new Error("Chromium is the required threaded baseline; --on-unsupported record is not allowed");
}
const resultPath = args["result-json"] ? path.resolve(args["result-json"]) : null;

// Serialized into the browser fixture for packages with the 0.3.0 API.
async function testPdfOperations(api, qpdf, makePdf, workerFs) {
  const assert = (ok, label) => { if (!ok) throw new Error("QPDF operations: " + label); };
  async function widths(data) {
    const result = await qpdf.exec(["--json", "/test.pdf"], { files: [{ name: "/test.pdf", data }] });
    const { pages, qpdf: [, objects] } = JSON.parse(result.stdout);
    return pages.map(page => objects["obj:" + page.object].value["/MediaBox"][2]).join(",");
  }
  const first = makePdf(201);
  const second = makePdf(202);
  if (workerFs) {
    const inputs = [];
    const mounted = await api.merge([new File([first], "a.pdf"), new Blob([second]), first], {
      inputMode: "workerfs", onInput: input => inputs.push(input.mode)
    });
    assert(inputs.join() === "workerfs,workerfs,memfs", "mixed filesystem modes");
    assert(await widths(mounted) === "201,202,201", "WORKERFS and MEMFS merge");
  }
  const joined = await api.merge([new File([first], "a.pdf"), new File([second], "a.pdf"), first.buffer]);
  assert(await widths(joined) === "201,202,201", "input order and repeated names");
  assert(await api.default.pageCount(joined) === 3, "page count");
  const selected = await api.extract(joined, { pages: "2,1-2" });
  assert(await widths(selected) === "202,201,202", "range and duplicate pages");
  const reversed = await qpdf.extract(joined, { pages: [2, 1] });
  assert(await widths(reversed) === "202,201", "page list");
  const groups = await api.split(joined, { pagesPerFile: 2 });
  assert(groups.length === 2 && await widths(groups[0]) === "201,202" &&
    await widths(groups[1]) === "201", "split groups and remainder");
  const pages = await qpdf.split(joined);
  assert(pages.length === 3 && await widths(pages[1]) === "202", "single-page split");
  const damaged = new TextDecoder().decode(first).replace("1 0 obj", "%1234\n1 0 obj");
  const repaired = await api.repair(new Blob([damaged]));
  assert(repaired.warnings.some(line => line.includes("WARNING")) &&
    (await api.check(repaired.data)).exitCode === 0, "repair warnings and validation");
  const linear = await api.linearize(joined);
  assert(new TextDecoder().decode(linear.slice(0, 512)).includes("/Linearized"), "linearization");
  const password = "@日本語 --test";
  const encrypted = await api.encrypt(linear, { password, bits: 256 });
  const missing = await qpdf.pageCount(encrypted).then(() => null, error => error);
  const wrong = await api.decrypt(encrypted, { password: "wrong" }).then(() => null, error => error);
  assert(missing?.exitCode === 2 && wrong?.exitCode === 2, "password enforcement");
  const decrypted = await api.decrypt(encrypted, { password });
  assert(await widths(decrypted) === "201,202,201", "password round trip");
}

// Serialized into Vite. Keep the CLI path for the published 0.7.x line.
async function testGhostscript(api, helpers) {
  const assert = (ok, label) => { if (!ok) throw new Error("Ghostscript: " + label); };
  const gs = await api.load();
  try {
    const ps = new TextEncoder().encode([
      "%!PS-Adobe-3.0", "<< /PageSize [200 120] >> setpagedevice",
      "0 0 1 setrgbcolor 20 20 60 60 rectfill",
      "/Helvetica findfont 12 scalefont setfont 10 10 moveto (Zoo) show showpage",
      "<< /PageSize [210 100] >> setpagedevice showpage", "%%EOF", ""
    ].join("\n"));
    const result = await gs.exec([
      "-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=pdfwrite", "-sOutputFile=/out/output.pdf", "/input.ps"
    ], {
      files: [{ name: "/input.ps", data: ps }], dirs: ["/out"], outputs: ["/out/output.pdf"], timeoutMs: 45000
    });
    const pdf = result.files.find(file => file.name === "/out/output.pdf")?.data;
    const decode = bytes => new TextDecoder("latin1").decode(bytes);
    assert(result.exitCode === 0 && pdf?.length > 100 && decode(pdf.slice(0, 5)) === "%PDF-" &&
      decode(pdf.slice(-256)).includes("%%EOF"), "invalid pdfwrite output");
    if (!helpers) return "PDF " + pdf.length + " bytes";

    const modes = [];
    const pages = await gs.renderPages(new File([pdf], "source.pdf"), {
      inputMode: "workerfs", dpi: 72, onInput: input => modes.push(input.mode)
    });
    const width = bytes => new DataView(bytes.buffer, bytes.byteOffset).getUint32(16);
    assert(modes.join() === "workerfs" && pages.length === 2 && width(pages[0]) === 200 &&
      width(pages[1]) === 210, "WORKERFS and page order");
    const jpeg = await gs.renderPage(pdf, { page: 2, format: "jpeg", jpegQuality: 85 });
    assert(jpeg[0] === 255 && jpeg[1] === 216, "JPEG output");
    const compressed = await gs.compressPdf(await gs.postscriptToPdf(ps), { preset: "screen" });
    assert((await gs.extractText(compressed)).includes("Zoo"), "text extraction");
    const gray = await gs.grayscalePdf(compressed);
    const raster = await gs.rasterizePdf(gray, { dpi: 72 });
    assert(await api.pageCount(raster) === 2, "named pageCount export");
    assert(decode((await gs.pdfToPostscript(gray)).slice(0, 4)) === "%!PS", "PostScript output");

    const failure = await gs.exec(["-dBATCH", "-dNOPAUSE", "-sDEVICE=png16m", "/missing.pdf"])
      .then(() => null, error => error);
    assert(failure instanceof api.GhostscriptExitError && failure.exitCode !== 0 &&
      (failure.stdout + failure.stderr).includes("missing.pdf"), "missing input diagnostics");
    assert(await gs.pageCount(pdf) === 2, "worker recovery");
    return "Ghostscript CLI, nine typed operations, WORKERFS and worker recovery";
  } finally {
    gs.dispose();
  }
}

const fixtures = {
  brotli: {
    expectedWasmCount: 1,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    browserTimeoutMs: 90000,
    main(packageName) {
      return `import { load, assets } from ${JSON.stringify(packageName)};

const status = document.querySelector("#status");
window.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets };
let brotli = null;
try {
  brotli = await load();
  if (brotli.profile !== "browser-full" || brotli.kind !== "cli" ||
      !assets.coreJsUrl || !assets.wasmUrl) {
    throw new Error("Brotli npm did not expose its reviewed browser-full CLI and emitted assets");
  }
  const original = new TextEncoder().encode("WASM Zoo Brotli immutable-release npm round trip. ".repeat(512));
  const compressed = await brotli.exec(["-q", "11", "-o", "/payload.br", "/payload.txt"], {
    files: [{ name: "/payload.txt", data: original }],
    outputs: ["/payload.br"],
    timeoutMs: 60000
  });
  const frame = compressed.files.find((file) => file.name === "/payload.br")?.data;
  if (compressed.exitCode !== 0 || !frame?.length || frame.length >= original.length) {
    throw new Error("Upstream Brotli CLI did not produce a smaller compressed stream");
  }
  await brotli.exec(["-t", "/payload.br"], {
    files: [{ name: "/payload.br", data: frame }],
    timeoutMs: 30000
  });
  const decompressed = await brotli.exec(["-d", "-o", "/roundtrip.txt", "/payload.br"], {
    files: [{ name: "/payload.br", data: frame }],
    outputs: ["/roundtrip.txt"],
    timeoutMs: 60000
  });
  const restored = decompressed.files.find((file) => file.name === "/roundtrip.txt")?.data;
  if (!restored || restored.length !== original.length ||
      restored.some((byte, index) => byte !== original[index])) {
    throw new Error("Brotli Vite/npm CLI round trip did not reproduce every byte");
  }
  window.__WASM_ZOO_NPM_SMOKE__ = {
    ok: true,
    detail: "upstream brotli CLI q11 compress/integrity/decompress " + original.length + " -> " + frame.length + " bytes",
    assets
  };
  status.textContent = "PASS";
} catch (error) {
  window.__WASM_ZOO_NPM_SMOKE__ = {
    ok: false, message: error?.message || String(error), stack: error?.stack || "", assets
  };
  status.textContent = "FAIL: " + (error?.message || error);
  throw error;
} finally {
  brotli?.dispose();
}
`;
    }
  },
  qpdf: {
    expectedWasmCount: 1,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    browserTimeoutMs: 90000,
    main(packageName) {
      const highLevel = !/^0\.[12]\./.test(version);
      return `import * as api from ${JSON.stringify(packageName)};
const { load, assets } = api;

function makeQpdfOnePagePdf(width = 200) {
  const parts = ["%PDF-1.4\\n"];
  const offsets = [0];
  const add = (id, body) => {
    offsets[id] = parts.join("").length;
    parts.push(id + " 0 obj\\n" + body + "\\nendobj\\n");
  };
  add(1, "<< /Type /Catalog /Pages 2 0 R >>");
  add(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  add(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + width + " 200] /Resources << >> /Contents 4 0 R >>");
  add(4, "<< /Length 0 >>\\nstream\\n\\nendstream");
  const xref = parts.join("").length;
  parts.push("xref\\n0 5\\n0000000000 65535 f \\n");
  for (let id = 1; id <= 4; id += 1) parts.push(String(offsets[id]).padStart(10, "0") + " 00000 n \\n");
  parts.push("trailer\\n<< /Size 5 /Root 1 0 R >>\\nstartxref\\n" + xref + "\\n%%EOF\\n");
  return new TextEncoder().encode(parts.join(""));
}
const pdfHeader = (bytes) => new TextDecoder("latin1").decode(bytes.slice(0, 5));

const status = document.querySelector("#status");
window.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets };
let qpdf = null;
try {
  qpdf = await load();
  if (qpdf.profile !== "browser-full" || qpdf.kind !== "cli" || !assets.coreJsUrl || !assets.wasmUrl) {
    throw new Error("QPDF npm did not expose its reviewed browser-full CLI and emitted assets");
  }
  const base = makeQpdfOnePagePdf();
  ${highLevel ? `await (${testPdfOperations.toString()})(api, qpdf, makeQpdfOnePagePdf, ${development});` : ""}
  // Keep Registry smoke compatible with the published 0.1.x wrapper.
  if (!${JSON.stringify(version.startsWith("0.1."))}) {
    const damaged = new TextDecoder().decode(base).replace("1 0 obj", "%1234\\n1 0 obj");
    const lines = [];
    const repaired = await qpdf.exec(["/damaged.pdf", "/fixed.pdf"], {
      files: [{ name: "/damaged.pdf", data: new Blob([damaged]) }],
      outputs: ["/fixed.pdf"],
      onStderr: line => lines.push(line),
      timeoutMs: 30000
    });
    if (repaired.exitCode !== 3 || !repaired.stderr.includes("WARNING") ||
        !lines.some(line => line.includes("WARNING")) || !repaired.files[0]?.data.length) {
      throw new Error("QPDF did not preserve warnings and repaired output");
    }
    const checked = await qpdf.exec(["--check", "/fixed.pdf"], { files: repaired.files, timeoutMs: 30000 });
    if (checked.exitCode !== 0) throw new Error("Repaired PDF failed validation");
    const failure = await qpdf.exec(["--check", "/missing.pdf"], { timeoutMs: 30000 })
      .then(() => null, error => error);
    if (failure?.exitCode !== 2 || !failure.stderr.includes("missing.pdf") ||
        failure.stdout !== "" || !Array.isArray(failure.files)) {
      throw new Error("QPDF did not reject a missing input with diagnostics");
    }
  }
  await qpdf.exec(["--check", "/input.pdf"], {
    files: [{ name: "/input.pdf", data: base }],
    timeoutMs: 30000
  });
  const linearized = await qpdf.exec(["/input.pdf", "/linear.pdf", "--linearize"], {
    files: [{ name: "/input.pdf", data: base }],
    outputs: ["/linear.pdf"],
    timeoutMs: 30000
  });
  const linearPdf = linearized.files.find((file) => file.name === "/linear.pdf")?.data;
  if (!linearPdf || pdfHeader(linearPdf) !== "%PDF-") throw new Error("QPDF linearized output is not a PDF");
  const encrypted = await qpdf.exec(["--encrypt", "user", "owner", "256", "--", "/linear.pdf", "/encrypted.pdf"], {
    files: [{ name: "/linear.pdf", data: linearPdf }],
    outputs: ["/encrypted.pdf"],
    timeoutMs: 30000
  });
  const encryptedPdf = encrypted.files.find((file) => file.name === "/encrypted.pdf")?.data;
  if (!encryptedPdf || pdfHeader(encryptedPdf) !== "%PDF-") throw new Error("QPDF encrypted output is not a PDF");
  const decrypted = await qpdf.exec(["--password=user", "--decrypt", "/encrypted.pdf", "/decrypted.pdf"], {
    files: [{ name: "/encrypted.pdf", data: encryptedPdf }],
    outputs: ["/decrypted.pdf"],
    timeoutMs: 30000
  });
  const decryptedPdf = decrypted.files.find((file) => file.name === "/decrypted.pdf")?.data;
  if (!decryptedPdf || pdfHeader(decryptedPdf) !== "%PDF-") throw new Error("QPDF decrypted output is not a PDF");
  await qpdf.exec(["--check", "/decrypted.pdf"], {
    files: [{ name: "/decrypted.pdf", data: decryptedPdf }],
    timeoutMs: 30000
  });
  window.__WASM_ZOO_NPM_SMOKE__ = {
    ok: true,
    detail: "QPDF ${highLevel ? "high-level operations and " : ""}check/linearize/AES-256 encrypt/decrypt " + base.length + " -> " + decryptedPdf.length + " bytes",
    assets
  };
  status.textContent = "PASS";
} catch (error) {
  window.__WASM_ZOO_NPM_SMOKE__ = { ok: false, message: error?.message || String(error), stack: error?.stack || "", assets };
  status.textContent = "FAIL: " + (error?.message || error);
  throw error;
} finally {
  qpdf?.dispose();
}
`;
    }
  },
  zstd: {
    expectedWasmCount: 1,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    browserTimeoutMs: 90000,
    main(packageName) {
      return `import { load, assets } from ${JSON.stringify(packageName)};

const status = document.querySelector("#status");
window.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets };
let zstd = null;
try {
  zstd = await load();
  if (zstd.profile !== "browser-full" || zstd.kind !== "cli" ||
      !assets.coreJsUrl || !assets.wasmUrl || !assets.workerUrl) {
    throw new Error("Zstandard npm did not expose its reviewed CLI profile and all three emitted assets");
  }
  const original = new TextEncoder().encode("Official Zstandard 1.5.7 WASM Zoo immutable-release npm integration. ".repeat(250));
  const compressed = await zstd.exec(["-q", "-f", "-5", "-o", "/compressed.zst", "/input.bin"], {
    files: [{ name: "/input.bin", data: original }],
    outputs: ["/compressed.zst"],
    timeoutMs: 60000
  });
  if (compressed.exitCode !== 0 || compressed.files.length !== 1)
    throw new Error("Original upstream CLI did not generate a Zstandard frame");
  const frame = compressed.files[0].data;
  if (frame.length >= original.length ||
      ![0x28, 0xb5, 0x2f, 0xfd].every((b, i) => frame[i] === b))
    throw new Error("Zstandard compressed data was not a real, smaller .zst frame");
  const decompressed = await zstd.exec(["-q", "-f", "-d", "-o", "/restored.bin", "/compressed.zst"], {
    files: [{ name: "/compressed.zst", data: frame }],
    outputs: ["/restored.bin"],
    timeoutMs: 60000
  });
  const restored = decompressed.files[0]?.data;
  if (!restored || restored.length !== original.length ||
      restored.some((byte, i) => byte !== original[i]))
    throw new Error("Zstandard Vite/npm upstream CLI roundtrip did not reproduce every byte");
  let rejected = false;
  try {
    await zstd.exec(["-q", "-f", "-d", "-o", "/broken.bin", "/invalid.zst"], {
      files: [{ name: "/invalid.zst", data: new Uint8Array([0, 1, 2, 3]) }],
      outputs: ["/broken.bin"],
      timeoutMs: 30000
    });
  } catch (_) { rejected = true; }
  if (!rejected) throw new Error("Malformed frame was not rejected by upstream zstd");
  window.__WASM_ZOO_NPM_SMOKE__ = {
    ok: true,
    detail: "original upstream zstd CLI compress/decompress/invalid-frame " + original.length + " -> " + frame.length + " bytes",
    assets
  };
  status.textContent = "PASS";
} catch (error) {
  window.__WASM_ZOO_NPM_SMOKE__ = {
    ok: false, message: error?.message || String(error), stack: error?.stack || "", assets
  };
  status.textContent = "FAIL: " + (error?.message || error);
  throw error;
} finally {
  zstd?.dispose();
}
`;
    }
  },
  jq: {
    expectedWasmCount: 1,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    main(packageName) {
      return `import { load, assets } from ${JSON.stringify(packageName)};\n\nconst status = document.querySelector("#status");\nwindow.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets };\nlet runtime = null;\ntry {\n  runtime = await load();\n  const input = new TextEncoder().encode(JSON.stringify({ items: [{ id: 1, active: true }, { id: 2, active: false }, { id: 3, active: true }] }));\n  const result = await runtime.exec(["-M", "-c", ".items | map(select(.active)) | map(.id)", "/input.json"], { files: [{ name: "/input.json", data: input }], timeoutMs: 30000 });\n  const stdout = result.stdout.trim();\n  if (result.exitCode !== 0) throw new Error("Unexpected jq exit code: " + result.exitCode);\n  if (stdout !== "[1,3]") throw new Error("Unexpected jq output: " + stdout);\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: true, detail: stdout, assets };\n  status.textContent = "PASS";\n} catch (error) {\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: false, message: error?.message || String(error), stack: error?.stack || "", assets };\n  status.textContent = "FAIL: " + (error?.message || error);\n  throw error;\n} finally {\n  runtime?.dispose();\n}\n`;
    }
  },
  libarchive: {
    expectedWasmCount: 4,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    main(packageName) {
      return `import { load, assets } from ${JSON.stringify(packageName)};\n\nfunction writeText(target, offset, text) {\n  const bytes = new TextEncoder().encode(text);\n  target.set(bytes.subarray(0, Math.max(0, target.length - offset)), offset);\n}\nfunction writeOctal(target, offset, length, value) {\n  const text = value.toString(8).padStart(length - 1, "0") + "\\0";\n  writeText(target, offset, text);\n}\nfunction makeTar(name, content) {\n  const data = new TextEncoder().encode(content);\n  const header = new Uint8Array(512);\n  writeText(header, 0, name);\n  writeOctal(header, 100, 8, 0o644);\n  writeOctal(header, 108, 8, 0);\n  writeOctal(header, 116, 8, 0);\n  writeOctal(header, 124, 12, data.length);\n  writeOctal(header, 136, 12, 0);\n  header.fill(0x20, 148, 156);\n  header[156] = "0".charCodeAt(0);\n  writeText(header, 257, "ustar\\0");\n  writeText(header, 263, "00");\n  let checksum = 0;\n  for (const byte of header) checksum += byte;\n  writeText(header, 148, checksum.toString(8).padStart(6, "0") + "\\0 ");\n  const padded = Math.ceil(data.length / 512) * 512;\n  const tar = new Uint8Array(512 + padded + 1024);\n  tar.set(header, 0);\n  tar.set(data, 512);\n  return tar;\n}\n\nconst status = document.querySelector("#status");\nwindow.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets };\nlet runtime = null;\ntry {\n  runtime = await load({ tool: "bsdtar" });\n  const tar = makeTar("hello.txt", "hello from wasm zoo\\n");\n  const result = await runtime.exec(["-xf", "/input.tar", "-C", "/out"], {\n    files: [{ name: "/input.tar", data: tar }],\n    dirs: ["/out"],\n    collectDirs: ["/out"]\n  });\n  if (result.exitCode !== 0) throw new Error("Unexpected bsdtar exit code: " + result.exitCode);\n  const extracted = result.files.find((file) => file.name === "/out/hello.txt");\n  if (!extracted) throw new Error("bsdtar did not return /out/hello.txt");\n  const text = new TextDecoder().decode(extracted.data);\n  if (text !== "hello from wasm zoo\\n") throw new Error("Unexpected extracted content: " + JSON.stringify(text));\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: true, detail: text.trim(), assets };\n  status.textContent = "PASS";\n} catch (error) {\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: false, message: error?.message || String(error), stack: error?.stack || "", assets };\n  status.textContent = "FAIL: " + (error?.message || error);\n  throw error;\n} finally {\n  runtime?.dispose();\n}\n`;
    }
  },
  imagemagick: {
    expectedWasmCount: 1,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    main(packageName) {
      return `import { load, assets } from ${JSON.stringify(packageName)};\n\nfunction readU32BE(bytes, offset) {\n  return (((bytes[offset] << 24) >>> 0) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;\n}\n\nconst status = document.querySelector("#status");\nwindow.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets };\nlet runtime = null;\ntry {\n  runtime = await load();\n  const ppm = new TextEncoder().encode("P3\\n4 4\\n255\\n255 0 0   0 255 0   0 0 255   255 255 255\\n255 255 0 255 0 255 0 255 255 0 0 0\\n255 0 0   0 255 0   0 0 255   255 255 255\\n255 255 0 255 0 255 0 255 255 0 0 0\\n");\n  const result = await runtime.exec(["/input.ppm", "-resize", "2x2!", "/out/output.png"], {\n    files: [{ name: "/input.ppm", data: ppm }],\n    dirs: ["/out"],\n    outputs: ["/out/output.png"],\n    timeoutMs: 30000\n  });\n  if (result.exitCode !== 0) throw new Error("Unexpected ImageMagick exit code: " + result.exitCode);\n  const output = result.files.find((file) => file.name === "/out/output.png");\n  if (!output) throw new Error("ImageMagick did not return /out/output.png");\n  const bytes = output.data;\n  const signature = [137, 80, 78, 71, 13, 10, 26, 10];\n  if (bytes.length < 24 || !signature.every((value, index) => bytes[index] === value)) throw new Error("Output does not have a PNG signature");\n  const width = readU32BE(bytes, 16);\n  const height = readU32BE(bytes, 20);\n  if (width !== 2 || height !== 2) throw new Error("Unexpected PNG dimensions: " + width + "x" + height);\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: true, detail: width + "x" + height + " PNG", assets };\n  status.textContent = "PASS";\n} catch (error) {\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: false, message: error?.message || String(error), stack: error?.stack || "", assets };\n  status.textContent = "FAIL: " + (error?.message || error);\n  throw error;\n} finally {\n  runtime?.dispose();\n}\n`;
    }
  },
  ghostscript: {
    expectedWasmCount: 1,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    browserTimeoutMs: 90000,
    main(packageName) {
      const helpers = !/^0\.[0-7]\./.test(version);
      return `import * as api from ${JSON.stringify(packageName)};
const { assets } = api;
const status = document.querySelector("#status");
window.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets };
try {
  const detail = await (${testGhostscript.toString()})(api, ${helpers});
  window.__WASM_ZOO_NPM_SMOKE__ = { ok: true, detail, assets };
  status.textContent = "PASS";
} catch (error) {
  window.__WASM_ZOO_NPM_SMOKE__ = { ok: false, message: error?.message || String(error), stack: error?.stack || "", assets };
  status.textContent = "FAIL: " + (error?.message || error);
  throw error;
}
`;
    }
  },
  libvips: {
    expectedWasmCount: 1,
    browserTimeoutMs: 120000,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    main(packageName) {
      return `import { load, assets } from ${JSON.stringify(packageName)};\n\nfunction decodeBase64(value) {\n  const binary = atob(value);\n  const out = new Uint8Array(binary.length);\n  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);\n  return out;\n}\n\nconst status = document.querySelector("#status");\nwindow.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets, crossOriginIsolated };\nlet runtime = null;\nlet image = null;\nlet resized = null;\ntry {\n  if (!crossOriginIsolated || typeof SharedArrayBuffer === "undefined") throw new Error("libvips smoke requires cross-origin isolation");\n  runtime = await load();\n  const vips = runtime.api;\n  const input = decodeBase64("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DA8J+BkYHh////DAAe9gT9Ce00PgAAAABJRU5ErkJggg==");\n  image = vips.Image.newFromBuffer(input);\n  if (image.width !== 2 || image.height !== 2) throw new Error("Unexpected libvips input size: " + image.width + "x" + image.height);\n  resized = image.resize(0.5);\n  if (resized.width !== 1 || resized.height !== 1) throw new Error("Unexpected libvips resized size: " + resized.width + "x" + resized.height);\n  const jpeg = resized.writeToBuffer(".jpg[Q=80]");\n  if (!jpeg || jpeg.byteLength < 20 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error("libvips JPEG encode failed");\n  const webp = resized.writeToBuffer(".webp[Q=80]");\n  if (!webp || webp.byteLength < 20) throw new Error("libvips WebP encode failed");\n  const magic = String.fromCharCode(...webp.slice(0, 12));\n  if (!magic.startsWith("RIFF") || magic.slice(8, 12) !== "WEBP") throw new Error("libvips WebP signature mismatch");\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: true, detail: "libvips " + vips.version() + " 2x2 -> 1x1 JPEG/WebP", assets, crossOriginIsolated };\n  status.textContent = "PASS";\n} catch (error) {\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: false, message: error?.message || String(error), stack: error?.stack || "", assets, crossOriginIsolated };\n  status.textContent = "FAIL: " + (error?.message || error);\n  throw error;\n} finally {\n  try { resized?.delete(); } catch {}\n  try { image?.delete(); } catch {}\n  runtime?.dispose();\n}\n`;
    }
  },
  ffmpeg: {
    expectedWasmCount: 1,
    browserTimeoutMs: 120000,
    resultKey: "__WASM_ZOO_NPM_SMOKE__",
    main(packageName) {
      return `import { load, assets } from ${JSON.stringify(packageName)};\n\nfunction makePcmS16le(sampleRate = 8000, seconds = 0.1) {\n  const count = Math.max(1, Math.floor(sampleRate * seconds));\n  const bytes = new Uint8Array(count * 2);\n  const view = new DataView(bytes.buffer);\n  for (let i = 0; i < count; i += 1) {\n    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 12000);\n    view.setInt16(i * 2, sample, true);\n  }\n  return bytes;\n}\nfunction ascii(bytes, start, length) {\n  return String.fromCharCode(...bytes.slice(start, start + length));\n}\n\nconst status = document.querySelector("#status");\nwindow.__WASM_ZOO_NPM_SMOKE__ = { phase: "loading", assets, crossOriginIsolated };\nlet runtime = null;\ntry {\n  if (!crossOriginIsolated || typeof SharedArrayBuffer === "undefined") throw new Error("FFmpeg smoke requires cross-origin isolation");\n  runtime = await load();\n  const pcm = makePcmS16le();\n  const result = await runtime.exec([\n    "-hide_banner", "-loglevel", "error", "-y",\n    "-f", "s16le", "-ar", "8000", "-ac", "1", "-i", "/input.pcm",\n    "-c:a", "pcm_s16le", "-f", "wav", "/output.wav"\n  ], {\n    files: [{ name: "/input.pcm", data: pcm }],\n    outputs: ["/output.wav"]\n  });\n  if (result.exitCode !== 0) throw new Error("Unexpected FFmpeg exit code: " + result.exitCode);\n  const output = result.files.find((file) => file.name === "/output.wav");\n  if (!output) throw new Error("FFmpeg did not return /output.wav");\n  const bytes = output.data;\n  if (bytes.byteLength < 44) throw new Error("FFmpeg WAV output is unexpectedly small: " + bytes.byteLength);\n  if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WAVE") throw new Error("FFmpeg WAV output does not have RIFF/WAVE framing");\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: true, detail: "FFmpeg raw PCM -> WAV " + bytes.byteLength + " bytes", assets, crossOriginIsolated };\n  status.textContent = "PASS";\n} catch (error) {\n  window.__WASM_ZOO_NPM_SMOKE__ = { ok: false, message: error?.message || String(error), stack: error?.stack || "", assets, crossOriginIsolated };\n  status.textContent = "FAIL: " + (error?.message || error);\n  throw error;\n} finally {\n  runtime?.dispose();\n}\n`;
    }
  }
};
const fixture = fixtures[slug];
if (!fixture) throw new Error(`No published npm smoke fixture for ${slug}`);

function run(args, options = {}) {
  const cli = process.env.npm_execpath;
  const result = spawnSync(cli ? process.execPath : npmCommand, cli ? [cli, ...args] : args, {
    encoding: "utf8",
    stdio: options.capture ? "pipe" : "inherit",
    cwd: options.cwd,
    env: options.env || process.env,
    shell: false
  });
  if (result.status !== 0) {
    const detail = options.capture ? `\n${result.stdout || ""}\n${result.stderr || ""}` : "";
    throw new Error(`npm ${args.join(" ")} failed with exit code ${result.status}${detail}`);
  }
  return result;
}

async function waitForHttp(url) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await listFiles(full, base));
    else out.push(path.relative(base, full).replaceAll(path.sep, "/"));
  }
  return out;
}

function contentType(file) {
  switch (path.extname(file).toLowerCase()) {
    case ".html": return "text/html; charset=utf-8";
    case ".js":
    case ".mjs": return "text/javascript; charset=utf-8";
    case ".css": return "text/css; charset=utf-8";
    case ".json": return "application/json; charset=utf-8";
    case ".wasm": return "application/wasm";
    case ".svg": return "image/svg+xml";
    default: return "application/octet-stream";
  }
}

async function startStaticServer(rootDir) {
  const resolvedRoot = path.resolve(rootDir);
  const rootPrefix = `${resolvedRoot}${path.sep}`;
  const server = http.createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url || "/", "http://127.0.0.1");
      let pathname = decodeURIComponent(requestUrl.pathname);
      if (pathname === "/") pathname = "/index.html";
      const target = path.resolve(resolvedRoot, `.${pathname}`);
      if (target !== resolvedRoot && !target.startsWith(rootPrefix)) {
        response.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
        response.end("Forbidden\n");
        return;
      }
      const stat = await fs.stat(target).catch(() => null);
      if (!stat?.isFile()) {
        response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        response.end("Not found\n");
        return;
      }
      const body = await fs.readFile(target);
      response.writeHead(200, {
        "content-type": contentType(target),
        "cache-control": "no-store",
        "cross-origin-opener-policy": "same-origin",
        "cross-origin-embedder-policy": "require-corp",
        "cross-origin-resource-policy": "same-origin"
      });
      response.end(body);
    } catch (error) {
      response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      response.end(`${error?.message || error}\n`);
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address !== "object") throw new Error("Static smoke server did not expose a TCP address.");
  return { server, url: `http://127.0.0.1:${address.port}/` };
}

async function closeStaticServer(server) {
  if (!server) return;
  await new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      server.closeAllConnections?.();
      finish();
    }, 2000);
    server.close(finish);
  });
}

const zoo = await readJson(path.join(root, "packages", slug, "package.json"));
const npmMeta = zoo.npm;
const localPackageSpec = process.env.WASM_ZOO_NPM_PACKAGE_SPEC || null;
const localCanary = Boolean(localPackageSpec) && npmMeta?.status === "canary";
if (zoo.status !== "available" || (npmMeta?.status !== "published" && !localCanary)) {
  throw new Error(`${slug} is not an available published distribution or explicit local canary tarball`);
}
const development = args.development === "true";
if (development && (!localPackageSpec || !npmMeta.development?.version)) throw new Error("Development smoke requires a local development tarball");
const version = development ? npmMeta.development.version :
  localPackageSpec && args.preview === "true" ? npmMeta.nextVersion ?? npmMeta.version : npmMeta?.version;
const packageName = npmMeta?.package;
if (!version || !packageName) throw new Error(`packages/${slug}/package.json is missing npm package/version`);
const packageSpec = localPackageSpec || `${packageName}@${version}`;
const temp = await fs.mkdtemp(path.join(os.tmpdir(), `wasm-zoo-npm-${slug}-vite-`));
let staticServer = null;
let browser = null;
let phase = "prepare";
const profile = zoo.profiles.find((entry) => entry.id === npmMeta.profile);
const requiresIsolation = Boolean(profile?.sharedArrayBuffer);
const compatibility = {
  schemaVersion: 1,
  package: slug,
  npmPackage: packageName,
  npmVersion: version,
  profile: npmMeta.profile,
  browser: selectedBrowser,
  browserVersion: null,
  status: "fail",
  testedAt: null,
  phase,
  detail: null,
  reason: null,
  runtimeCapabilities: null,
  responseHeaders: null,
  runtimeRequirements: {
    sharedArrayBuffer: requiresIsolation,
    crossOriginIsolated: requiresIsolation
  }
};

try {
  if (npmMeta.registryShasum && !process.env.WASM_ZOO_NPM_PACKAGE_SPEC) {
    // Manual first publications are bound to the exact SHA-1 of the
    // three-browser-verified immutable Release-derived tarball. Future
    // Registry-backed smokes must keep observing that reviewed identity.
    phase = "registry-integrity";
    const expectedShasum = npmMeta.registryShasum;
    const registryValue = JSON.parse(run([
      "view", `${packageName}@${version}`, "dist.shasum", "--json",
      "--registry", "https://registry.npmjs.org/"
    ], { capture: true }).stdout.trim());
    // npm 12 can return either a JSON string or a single-item array for view --json.
    const observedShasum = typeof registryValue === "string" ? registryValue :
      (Array.isArray(registryValue) && registryValue.length === 1 ? registryValue[0] : null);
    if (observedShasum !== expectedShasum) {
      throw new Error(`Registry ${packageName}@${version} SHA-1 does not match the reviewed tarball: expected ${expectedShasum}, received ${observedShasum}`);
    }
    console.log(`[OK] npm Registry ${packageName}@${version} matches reviewed SHA-1 ${expectedShasum}`);
  }
  const appPackage = {
    private: true,
    type: "module",
    dependencies: { [packageName]: version },
    devDependencies: { vite: VITE_VERSION, playwright: PLAYWRIGHT_VERSION }
  };
  await fs.writeFile(path.join(temp, "package.json"), `${JSON.stringify(appPackage, null, 2)}\n`);
  await fs.mkdir(path.join(temp, "src"), { recursive: true });
  await fs.writeFile(path.join(temp, "index.html"), `<!doctype html>\n<meta charset="utf-8">\n<title>WASM Zoo npm ${slug} Vite smoke</title>\n<pre id="status">STARTING</pre>\n<script type="module" src="/src/main.js"></script>\n`);
  await fs.writeFile(path.join(temp, "vite.config.mjs"), `import { defineConfig } from "vite";\nexport default defineConfig({ build: { target: "es2022", assetsInlineLimit: 0 } });\n`);
  await fs.writeFile(path.join(temp, "src", "main.js"), fixture.main(packageName));

  phase = "install";
  console.log(`[npm-smoke:${slug}] installing ${packageSpec}, vite@${VITE_VERSION}, playwright@${PLAYWRIGHT_VERSION}`);
  run(["install", "--ignore-scripts", "--no-audit", "--no-fund", "--package-lock=false", packageSpec, `vite@${VITE_VERSION}`, `playwright@${PLAYWRIGHT_VERSION}`], { cwd: temp });

  const installed = await readJson(path.join(temp, "node_modules", ...packageName.split("/"), "package.json"));
  if (installed.version !== version) throw new Error(`Registry package version mismatch: expected ${version}, installed ${installed.version}`);
  if (development && installed.private !== true) throw new Error("Development builds must be private");

  phase = "build";
  console.log(`[npm-smoke:${slug}] building production Vite bundle`);
  run(["exec", "--", "vite", "build"], { cwd: temp });
  const dist = path.join(temp, "dist");
  const built = await listFiles(dist);
  const wasmFiles = built.filter((name) => name.endsWith(".wasm"));
  if (wasmFiles.length < fixture.expectedWasmCount) {
    throw new Error(`Vite build emitted ${wasmFiles.length} Wasm asset(s); expected at least ${fixture.expectedWasmCount}: ${built.join(", ")}`);
  }

  phase = "browser-install";
  if (process.env.WASM_ZOO_PLAYWRIGHT_PREINSTALLED === "1") {
    console.log(`[npm-smoke:${slug}] using preinstalled Playwright ${selectedBrowser}`);
  } else {
    console.log(`[npm-smoke:${slug}] installing Playwright ${selectedBrowser}`);
    const installArgs = ["exec", "--", "playwright", "install"];
    if (process.env.WASM_ZOO_PLAYWRIGHT_WITH_DEPS === "1") installArgs.push("--with-deps");
    installArgs.push(selectedBrowser);
    run(installArgs, { cwd: temp });
  }

  phase = "serve";
  console.log(`[npm-smoke:${slug}] serving production dist with in-process Node HTTP server`);
  const served = await startStaticServer(dist);
  staticServer = served.server;
  await waitForHttp(served.url);

  const requireFromFixture = createRequire(path.join(temp, "package.json"));
  phase = "browser-launch";
  const browserType = requireFromFixture("playwright")[selectedBrowser];
  browser = await browserType.launch({ headless: true });
  compatibility.browserVersion = browser.version();
  const page = await browser.newPage();
  if (requiresIsolation) {
    await page.addInitScript(() => {
      const probe = {
        secureContext: isSecureContext,
        crossOriginIsolated,
        sharedArrayBuffer: typeof SharedArrayBuffer === "function",
        worker: typeof Worker === "function",
        webAssembly: typeof WebAssembly === "object",
        wasmSharedMemory: false
      };
      try {
        probe.wasmSharedMemory = new WebAssembly.Memory({ initial: 1, maximum: 1, shared: true }).buffer instanceof SharedArrayBuffer;
      } catch {}
      window.__WASM_ZOO_THREAD_PROBE__ = probe;
    });
  }
  const browserLogs = [];
  page.on("console", (message) => browserLogs.push(`[console:${message.type()}] ${message.text()}`));
  page.on("pageerror", (error) => browserLogs.push(`[pageerror] ${error.stack || error}`));
  phase = "runtime-preflight";
  const response = await page.goto(served.url, { waitUntil: "load", timeout: 30000 });
  let unsupported = false;
  if (requiresIsolation) {
    compatibility.responseHeaders = response ? await response.allHeaders() : null;
    compatibility.runtimeCapabilities = await page.evaluate(() => window.__WASM_ZOO_THREAD_PROBE__ || null);
    const preflight = assessThreadedRuntime({
      headers: compatibility.responseHeaders,
      capabilities: compatibility.runtimeCapabilities
    });
    if (preflight.status === "fail") throw new Error(preflight.reason);
    if (preflight.status === "unsupported") {
      compatibility.status = "unsupported";
      compatibility.phase = preflight.phase;
      compatibility.reason = preflight.reason;
      if (onUnsupported !== "record") throw new Error(`Unsupported threaded browser environment: ${preflight.reason}`);
      unsupported = true;
      console.log(`[UNSUPPORTED] ${packageSpec} in ${selectedBrowser}: ${preflight.reason}`);
    }
  }
  if (!unsupported) {
    phase = "browser-operation";
    await page.waitForFunction((key) => window[key]?.ok === true || window[key]?.ok === false, fixture.resultKey, { timeout: fixture.browserTimeoutMs || 60000 });
    const result = await page.evaluate((key) => window[key], fixture.resultKey);
    if (!result?.ok) {
      throw new Error(`Published npm ${slug} failed in Vite production build: ${result?.message || "unknown error"}\n${result?.stack || ""}\n${browserLogs.join("\n")}`);
    }
    compatibility.status = "pass";
    compatibility.phase = "complete";
    compatibility.detail = result.detail;
    console.log(`[OK] ${packageSpec} installed from npm package spec, built with Vite ${VITE_VERSION}, and executed ${slug} in ${selectedBrowser}; detail=${JSON.stringify(result.detail)}`);
  }
} catch (error) {
  if (compatibility.status !== "unsupported") {
    compatibility.status = "fail";
    compatibility.phase = phase;
    compatibility.reason = error?.message || String(error);
  }
  throw error;
} finally {
  compatibility.testedAt = new Date().toISOString();
  if (browser) await browser.close().catch(() => {});
  await closeStaticServer(staticServer);
  await fs.rm(temp, { recursive: true, force: true });
  if (resultPath) {
    await fs.mkdir(path.dirname(resultPath), { recursive: true });
    await fs.writeFile(resultPath, `${JSON.stringify(compatibility, null, 2)}\n`);
    console.log(`[npm-smoke:${slug}] wrote compatibility result: ${resultPath}`);
  }
  if (process.env.GITHUB_STEP_SUMMARY && resultPath) {
    await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,
      `### ${packageName}@${version} — ${selectedBrowser}\n\nStatus: **${compatibility.status.toUpperCase()}**\n\n${compatibility.reason || compatibility.detail || ""}\n\n`);
  }
  console.log(`[npm-smoke:${slug}] cleanup complete`);
}
