import qpdf, { load, type QpdfResult, type QpdfRuntime } from "@wasm-zoo/qpdf";
import hosted, { load as loadHosted } from "@wasm-zoo/qpdf/self-hosted";

async function typeCheck(file: File, bytes: Uint8Array) {
  const runtime: QpdfRuntime = await load({ wasmUrl: qpdf.assets.wasmUrl });
  const hostedRuntime: QpdfRuntime = await loadHosted({ baseUrl: "/qpdf/" });
  const result: QpdfResult = await runtime.exec(["--check", "/input.pdf"], {
    files: [{ name: "/input.pdf", data: file }, { name: "/other.pdf", data: bytes }],
    onLog: ({ stream, message }) => console.log(stream, message.toUpperCase()),
    onStderr: line => console.warn(line.trim())
  });
  new Blob([result.files[0].data]);
  // @ts-expect-error The self-hosted entry does not bundle asset URLs.
  hosted.assets;
  // @ts-expect-error The runtime accepts binary inputs.
  await hostedRuntime.exec([], { files: [{ name: "/bad", data: "text" }] });
  // @ts-expect-error Only the browser-full profile is distributed.
  await qpdf.load({ profile: "other" });
}
