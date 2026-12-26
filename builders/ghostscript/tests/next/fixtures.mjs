// Deterministic fixtures. A new page width makes reordering or stale output visible.
export function postscript(pages = 1) {
  const lines = ["%!PS-Adobe-3.0"];
  for (let i = 1; i <= pages; i++) {
    lines.push("<< /PageSize [" + (239 + i) + " 160] >> setpagedevice",
      "0.9 0.2 0.1 setrgbcolor 24 30 190 105 rectfill",
      "0 setgray /Helvetica findfont 14 scalefont setfont 12 12 moveto (Zoo page " + i + ") show",
      "showpage");
  }
  return Buffer.from(lines.join("\n") + "\n%%EOF\n");
}

// Each page has its own uncompressed synthetic RGB image and selectable text.
// Optional whitespace before xref isolates the cost of input copies and seeks.
export function scanPdf(padding = 0, pages = 1) {
  const parts = [Buffer.from("%PDF-1.4\n")];
  const length = () => parts.reduce((sum, part) => sum + part.length, 0);
  const offsets = [];
  function add(body, stream) {
    offsets.push(length());
    parts.push(Buffer.from(offsets.length + " 0 obj\n<< " + body));
    if (stream) {
      parts.push(Buffer.from(" /Length " + stream.length + " >>\nstream\n"), stream, Buffer.from("\nendstream"));
    } else parts.push(Buffer.from(" >>"));
    parts.push(Buffer.from("\nendobj\n"));
  }
  add("/Type /Catalog /Pages 2 0 R");
  const pageIds = Array.from({ length: pages }, (_, i) => 3 + 3 * i);
  const font = 3 + 3 * pages;
  add("/Type /Pages /Kids [" + pageIds.map(id => id + " 0 R").join(" ") + "] /Count " + pages);
  for (const [i, id] of pageIds.entries()) {
    const pixels = Buffer.alloc(960 * 640 * 3);
    for (let y = 0; y < 640; y++) {
      for (let x = 0; x < 960; x++) {
        const offset = (y * 960 + x) * 3;
        pixels[offset] = ((x >> 2) + 8 * i) % 256;
        pixels[offset + 1] = y >> 2;
        pixels[offset + 2] = ((x >> 5) ^ (y >> 5)) & 1 ? 70 : 190;
      }
    }
    add("/Type /Page /Parent 2 0 R /MediaBox [0 0 240 160] /Contents " + (id + 1) + " 0 R " +
      "/Resources << /XObject << /Im " + (id + 2) + " 0 R >> /Font << /F " + font + " 0 R >> >>");
    const label = pages === 1 ? "Zoo scan" : "Zoo scan " + (i + 1);
    add("", Buffer.from("q 240 0 0 160 0 0 cm /Im Do Q\nBT /F 14 Tf 12 12 Td (" + label + ") Tj ET\n"));
    add("/Type /XObject /Subtype /Image /Width 960 /Height 640 /ColorSpace /DeviceRGB /BitsPerComponent 8", pixels);
  }
  add("/Type /Font /Subtype /Type1 /BaseFont /Helvetica");
  parts.push(Buffer.alloc(padding, 32));
  const start = length();
  const entries = offsets.map(n => String(n).padStart(10, "0") + " 00000 n \n");
  const size = entries.length + 1;
  parts.push(Buffer.from("xref\n0 " + size + "\n0000000000 65535 f \n" + entries.join("") +
    "trailer\n<< /Size " + size + " /Root 1 0 R >>\nstartxref\n" + start + "\n%%EOF\n"));
  return Buffer.concat(parts);
}
