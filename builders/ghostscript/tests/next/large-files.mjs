// Run in a fresh browser page with a real, multi-page RGB PDF in the file picker.
// Reuse a one-MiB Blob as in the QPDF 1.0 smoke test. This places xref beyond
// a 600 MiB stream without allocating a 600 MiB JavaScript string.
export async function checkLargeFiles() {
  function blankPage(mib) {
    const chunk = new Blob([new Uint8Array(1024 * 1024).fill(32)]);
    const length = mib * chunk.size;
    let header = "%PDF-1.4\n";
    const offsets = [];
    function object(body) {
      offsets.push(header.length);
      header += offsets.length + " 0 obj\n" + body;
    }
    object("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    object("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    object("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << >> /Contents 4 0 R >>\nendobj\n");
    object("<< /Length " + length + " >>\nstream\n");
    const end = "\nendstream\nendobj\n";
    const entries = offsets.map(offset => String(offset).padStart(10, "0") + " 00000 n \n");
    const trailer = "xref\n0 5\n0000000000 65535 f \n" + entries.join("") +
      "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n" + (header.length + length + end.length) + "\n%%EOF\n";
    return new File([header, ...Array(mib).fill(chunk), end, trailer], "input.pdf");
  }

  const gs = await (await import("/index.mjs")).load();
  const qpdf = await (await import("/qpdf/index.mjs")).load();
  const modes = [];
  const deadline = { timeoutMs: 120_000 };
  const options = { ...deadline, onInput: ({ mode }) => modes.push(mode) };
  async function verify(data, pages) {
    if ((await qpdf.check(data, deadline)).exitCode !== 0 || await qpdf.pageCount(data, deadline) !== pages) {
      throw new Error("QPDF could not validate " + pages + " pages");
    }
  }
  try {
    if (await gs.pageCount(blankPage(600), options) !== 1) throw new Error("600 MiB page count failed");
    await verify(await gs.compressPdf(blankPage(128), options), 1);

    // pdfwrite discards the blank page's whitespace. Also exercise a genuinely
    // large output using distinct images and check every page label in order.
    const input = document.querySelector("input").files[0];
    const { files } = await gs.exec([
      "-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=pdfwrite",
      "-dDetectDuplicateImages=false", "-dDownsampleColorImages=false",
      "-dEncodeColorImages=false", "-dUseFlateCompression=false",
      "-sOutputFile=/out.pdf", "/in.pdf"
    ], { ...options, files: [{ name: "/in.pdf", data: input }], outputs: ["/out.pdf"] });
    const output = files[0].data;
    if (Math.min(input.size, output.length) < 128 * 1024 * 1024) throw new Error("Expected a large PDF rewrite");
    await verify(output, 74);
    const text = await gs.extractText(output, deadline);
    const labels = [...text.matchAll(/Zoo scan\s+(\d+)/g)];
    if (labels.length !== 74 || labels.some((match, i) => Number(match[1]) !== i + 1)) {
      throw new Error("Missing or reordered scan label");
    }
    if (modes.join() !== "workerfs,workerfs,workerfs") throw new Error("Input modes: " + modes.join());
    return { inputBytes: input.size, outputBytes: output.length, pages: labels.length };
  } finally {
    gs.dispose();
    qpdf.dispose();
  }
}
