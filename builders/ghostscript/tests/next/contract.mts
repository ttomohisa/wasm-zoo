// Compile with only DOM, only WebWorker, and only Node.js globals.
import gs, {
  GhostscriptError, GhostscriptExitError, type GhostscriptErrorCode, type GhostscriptResult,
  type GhostscriptRuntime, type GhostscriptSuccess, type GhostscriptBytes, type RenderPageOptions
} from "@wasm-zoo/ghostscript";
import hosted from "@wasm-zoo/ghostscript/self-hosted";

type Equal<A, B> = (<T>() => T extends A ? 0 : 1) extends (<T>() => T extends B ? 0 : 1) ? true : false;
type Assert<T extends true> = T;
type Count = Assert<Equal<ReturnType<typeof gs.pageCount>, Promise<number>>>;
type Text = Assert<Equal<ReturnType<typeof gs.extractText>, Promise<string>>>;
type Image = Assert<Equal<ReturnType<typeof gs.renderPage>, Promise<Uint8Array<ArrayBuffer>>>>;
type Images = Assert<Equal<ReturnType<typeof gs.renderPages>, Promise<GhostscriptBytes[]>>>;
type Codes = Assert<Equal<GhostscriptErrorCode,
  "GHOSTSCRIPT_LOAD" | "GHOSTSCRIPT_INPUT" | "GHOSTSCRIPT_EXIT" | "GHOSTSCRIPT_RUNTIME" |
  "GHOSTSCRIPT_OUTPUT" | "GHOSTSCRIPT_DISPOSED" | "GHOSTSCRIPT_TIMEOUT" | "GHOSTSCRIPT_ABORTED">>;

async function check(file: File, signal: AbortSignal) {
  const runtime: GhostscriptRuntime = await gs.load({ profile: "browser-full" });
  const selfHosted: GhostscriptRuntime = await hosted.load({ baseUrl: "/gs/" });
  try {
    const page = await gs.pageCount(file);
    const options = { page, format: "jpeg", jpegQuality: 85, signal } satisfies RenderPageOptions;
    new Blob([await runtime.renderPage(file, options)], { type: "image/jpeg" });
    const pdf: GhostscriptBytes = await gs.postscriptToPdf(await gs.pdfToPostscript(file));
    const compressed: GhostscriptBytes = await gs.compressPdf(pdf, { preset: "ebook" });
    const gray: GhostscriptBytes = await gs.grayscalePdf(compressed);
    const raster: GhostscriptBytes = await gs.rasterizePdf(gray, { dpi: 96 });
    const result: GhostscriptSuccess = await runtime.exec(["--version"], {
      onInput: ({ size, mode }) => [size.toFixed(), mode.toUpperCase()],
      onLog: ({ stream, message }) => [stream.toUpperCase(), message.trim()],
      files: [{ name: "/in.pdf", data: raster }]
    });
    const status: 0 = result.exitCode;
  } catch (error) {
    if (error instanceof GhostscriptExitError) {
      const result: GhostscriptResult = error;
      const code: "GHOSTSCRIPT_EXIT" = error.code;
    } else if (error instanceof GhostscriptError) {
      const code: GhostscriptErrorCode = error.code;
      // @ts-expect-error Only a CLI exit provides this status.
      error.exitCode;
    }
  } finally {
    runtime.dispose();
    selfHosted.dispose();
  }
  // @ts-expect-error No bundled asset URLs on the self-hosted entry.
  hosted.assets;
  // @ts-expect-error CLI file data is binary.
  await runtime.exec([], { files: [{ name: "/in.pdf", data: "text" }] });
  // @ts-expect-error The browser-full profile is the only one shipped.
  await gs.load({ profile: "other" });
  // @ts-expect-error No native disk access.
  await gs.pageCount(file, { inputMode: "disk" });
  // @ts-expect-error Higher-level operations control their virtual paths.
  await gs.renderPages(file, { outputs: ["/out.png"] });
  // @ts-expect-error JPEG quality cannot be set on a PNG.
  await gs.renderPage(file, { format: "png", jpegQuality: 80 });
  // @ts-expect-error Only the documented PDF presets are accepted.
  await gs.compressPdf(file, { preset: "high" });
}
