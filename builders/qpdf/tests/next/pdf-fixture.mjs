export function makePdf(pages = 1) {
  const kids = Array.from({ length: pages }, (_, i) => (i + 3) + " 0 R");
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + pages + " >>",
    ...kids.map(() => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << >> >>")];
  let pdf = "%PDF-1.4\n";
  const size = objects.length + 1;
  let xref = "xref\n0 " + size + "\n0000000000 65535 f \n";
  for (const [i, obj] of objects.entries()) {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += (i + 1) + " 0 obj\n" + obj + "\nendobj\n";
  }
  return Buffer.from(pdf + xref + "trailer\n<< /Size " + size + " /Root 1 0 R >>\nstartxref\n" + pdf.length + "\n%%EOF\n");
}
