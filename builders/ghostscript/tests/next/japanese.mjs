// Map a missing Japanese font only inside this job. The substitute's
// appearance and metrics differ from the original Ryumin-Light typeface.
export async function japaneseProof(gs) {
  const ps = [
    "%!PS-Adobe-3.0", "<< /PageSize [250 84] >> setpagedevice",
    "/Ryumin-Light-UniJIS-UTF16-H findfont 24 scalefont setfont",
    // UTF-16BE for 日本語の表示確認.
    "14 22 moveto <65E5672C8A9E306E8868793A78BA8A8D> show showpage", ""
  ].join("\n");
  const mapping = "/Ryumin-Light << /FileType /TrueType " +
    "/Path (%rom%Resource/CIDFSubst/DroidSansFallback.ttf) /CSI [(Japan1) 6] >> ;\n";
  const { files } = await gs.exec([
    "-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-I/fonts",
    "-sDEVICE=pdfwrite", "-sOutputFile=/proof.pdf", "/input.ps"
  ], {
    files: [
      { name: "/fonts/cidfmap", data: new Blob([mapping]) },
      { name: "/input.ps", data: new Blob([ps]) }
    ],
    outputs: ["/proof.pdf"], timeoutMs: 30_000
  });
  return files[0].data;
}
