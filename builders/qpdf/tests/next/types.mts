import qpdf, { load, merge, split, extract, encrypt, decrypt, repair, linearize, check, pageCount,
  QpdfError, QpdfExitError, type QpdfErrorCode, type QpdfSuccess,
  type QpdfResult, type QpdfRuntime, type PdfBytes } from "@wasm-zoo/qpdf";
import hosted, { load as loadHosted } from "@wasm-zoo/qpdf/self-hosted";
import { pageCount as nodePageCount } from "@wasm-zoo/qpdf/node";

async function typeCheck(file: File, bytes: Uint8Array) {
  const runtime: QpdfRuntime = await load({ wasmUrl: qpdf.assets.wasmUrl });
  const bufferCount: number = await nodePageCount(Buffer.from(bytes));
  try {
    const checked: QpdfSuccess = await check(file);
    const status: 0 | 3 = checked.exitCode;
  } catch (error) {
    if (error instanceof QpdfExitError) {
      const failure: QpdfResult = error;
      const code: "QPDF_EXIT" = error.code;
    } else if (error instanceof QpdfError) {
      const code: QpdfErrorCode = error.code;
      // @ts-expect-error Only CLI failures carry an exit code.
      error.exitCode;
    }
  }
  const hostedRuntime: QpdfRuntime = await loadHosted({ baseUrl: "/qpdf/" });
  const result: QpdfResult = await runtime.exec(["--check", "/input.pdf"], {
    files: [{ name: "/input.pdf", data: file }, { name: "/other.pdf", data: bytes }],
    onLog: ({ stream, message }) => console.log(stream, message.toUpperCase()),
    onStderr: line => console.warn(line.trim())
  });
  new Blob([result.files[0].data]);
  const combined = await merge([file, bytes, new ArrayBuffer(0)], {
    timeoutMs: 500, inputMode: "workerfs",
    onInput: ({ name, size, mode }) => console.log(name, size.toFixed(), mode)
  });
  // @ts-expect-error Unknown filesystem mode.
  await runtime.pageCount(file, { inputMode: "disk" });
  const chunks: PdfBytes[] = await split(combined, { pagesPerFile: 2 });
  const part = await extract(chunks[0], { pages: [2, 1] as const });
  const protectedPdf = await encrypt(part, { password: "test", bits: 256 });
  const plain = await decrypt(protectedPdf, { password: "test" });
  const fixed = await repair(plain, { onStderr: line => console.warn(line.trim()) });
  const count: number = await pageCount(await linearize(fixed.data));
  const validation: QpdfResult = await check(await hostedRuntime.extract(file, { pages: "1-z" }));
  new Blob([await qpdf.merge([file, bytes])]);
  // @ts-expect-error Selection is required.
  await extract(bytes);
  // @ts-expect-error Passwords are required for encryption.
  await runtime.encrypt(file, {});
  // @ts-expect-error The high-level API supports only AES-256.
  await encrypt(bytes, { password: "test", bits: 40 });
  // @ts-expect-error High-level callers cannot override virtual output paths.
  await qpdf.split(file, { outputs: ["/bad"] });
  // @ts-expect-error The self-hosted entry does not bundle asset URLs.
  hosted.assets;
  // @ts-expect-error The runtime accepts binary inputs.
  await hostedRuntime.exec([], { files: [{ name: "/bad", data: "text" }] });
  // @ts-expect-error Only the browser-full profile is distributed.
  await qpdf.load({ profile: "other" });
}
