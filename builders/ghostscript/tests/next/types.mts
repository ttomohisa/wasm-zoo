import gs, {
  load, postscriptToPdf, compressPdf, extractText, renderPage, GhostscriptExitError,
  type GhostscriptSource, type GhostscriptBytes
} from "@wasm-zoo/ghostscript";
import { extract } from "@wasm-zoo/qpdf";
import { load as selfHosted } from "@wasm-zoo/ghostscript/self-hosted";
import { pageCount } from "@wasm-zoo/ghostscript/node";

async function check(input: GhostscriptSource, signal: AbortSignal) {
  const pdf = await postscriptToPdf(input, { signal, epsCrop: true });
  const compressed: GhostscriptBytes = await compressPdf(pdf, { preset: "printer" });
  const covers = await extract(new File([pdf], "book.pdf"), { pages: "z,1" });
  const proofs: GhostscriptBytes[] = await gs.renderPages(covers, { dpi: 72, timeoutMs: 30_000 });
  const count: number = await pageCount(Buffer.from(compressed));
  const text: string = await extractText(new Blob([pdf]));
  const pages: Uint8Array[] = await gs.renderPages(compressed, { firstPage: 1, lastPage: count });
  const hosted = await selfHosted({ baseUrl: "/vendor/gs/" });
  const runtime = await load({ profile: "browser-full" });
  try {
    await hosted.renderPage(input, { format: "jpeg", jpegQuality: 90 });
    await runtime.rasterizePdf(await gs.grayscalePdf(pdf), { dpi: 300 });
    await runtime.pdfToPostscript(pdf, { onInput: ({ mode }) => console.log(mode) });
    const result = await runtime.exec(["--version"], { onStdout: line => line.trim() });
    const ok: 0 = result.exitCode;
    console.log(pages, proofs, text, ok);
  } catch (error) {
    if (error instanceof GhostscriptExitError) console.log(error.exitCode, error.files, error.stdout, error.stderr);
  } finally {
    runtime.dispose();
    hosted.dispose();
  }
  // @ts-expect-error JPEG quality is meaningless for PNG.
  await renderPage(pdf, { format: "png", jpegQuality: 90 });
  // @ts-expect-error A host file path is not a virtual input.
  await renderPage("input.pdf");
  // @ts-expect-error Helpers do not accept arbitrary CLI flags.
  await compressPdf(pdf, { preset: "-dNOSAFER" });
}
