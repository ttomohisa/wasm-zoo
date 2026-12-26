// Independent quality checks for the two /ebook workloads. This code only
// runs with --proofs. Poppler's rendering work is outside all latency runs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

function decode(input, pages) {
  const ppm = execFileSync("pdftoppm", ["-r", "144", "-"], { input, maxBuffer: 10 * 1024 * 1024 });
  const header = Buffer.from("P6\n480 320\n255\n");
  const length = 480 * 320 * 3;
  const stride = header.length + length;
  assert.equal(ppm.length, pages * stride);
  const pixels = Buffer.alloc(pages * length);
  for (let i = 0; i < pages; i++) {
    const start = i * stride;
    assert.deepEqual(ppm.subarray(start, start + header.length), header);
    ppm.copy(pixels, i * length, start + header.length, start + stride);
  }
  const text = execFileSync("pdftotext", ["-layout", "-", "-"], { input, encoding: "utf8" })
    .split("\f").filter(page => page.trim()).map(page => page.replace(/\s+/g, " ").trim());
  assert.deepEqual(text, Array.from({ length: pages }, (_, i) => pages === 1 ? "Zoo scan" : "Zoo scan " + (i + 1)));
  return { pixels, sha256: createHash("sha256").update(pixels).digest("hex") };
}

export function compareRewrites(original, pages, outputs) {
  const input = decode(original, pages);
  const results = [];
  for (const [key, pdf] of outputs) {
    const { pixels, sha256 } = decode(pdf, pages);
    let error = 0;
    for (let i = 0; i < pixels.length; i++) error += Math.abs(input.pixels[i] - pixels[i]);
    results.push({ key, pdfBytes: pdf.length, meanAbsoluteError: +(error / pixels.length).toFixed(5),
      rgbSha256: sha256, textMatches: true });
  }
  return { pages, inputBytes: original.length, inputRgbSha256: input.sha256, results };
}
