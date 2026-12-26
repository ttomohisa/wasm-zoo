# Migrating to @wasm-zoo/ghostscript 0.8

Existing browser `load()`, `exec(args, options)`, `dispose()` and classic
`WasmZooGhostscript.loadHosted()` calls still work. Keep the launcher and Wasm
from the same build. Older self-hosted cores use MEMFS in auto mode. For the
new features use the 0.8 launcher, wrappers and Wasm together.

The single-threaded 0.8 profile omits the Tesseract engine. Earlier builds did
not supply its trained language data. Applications that supplied their own
trained data should keep their OCR-capable build or run OCR separately.
`extractText` uses `txtwrite` and reads existing text only.

## From a direct Emscripten factory

With `@okathira/ghostpdl-wasm` or `@jspawn/ghostscript-wasm`, applications can write input to
`FS`, call `callMain`, read the output and clean up virtual files. For a common
task, pass the original bytes or File directly.

```js
import { compressPdf } from "@wasm-zoo/ghostscript";

const pdf = await compressPdf(input, { preset: "ebook" });
```

For custom flags, supply virtual paths for one command. This example extracts
a grayscale preview of page 3.

```js
import { load } from "@wasm-zoo/ghostscript";

const gs = await load();
try {
  const { files } = await gs.exec([
    "-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=pnggray",
    "-dFirstPage=3", "-dLastPage=3", "-r96", "-sOutputFile=/page.png", "/in.pdf"
  ], { files: [{ name: "/in.pdf", data: input }], outputs: ["/page.png"] });
  console.log(files[0]?.data);
} finally {
  gs.dispose();
}
```

Pass each output explicitly into the next operation. Files never persist between
calls, even when a worker stays warm. Large File and Blob inputs may be mounted
read-only. Select `inputMode: "memfs"` for writable inputs.

## Errors and cancellation

Use the exported `GhostscriptError` and its `code`. CLI diagnostic text can
change with upstream versions. Ghostscript prints some errors to stdout, so
inspect both streams.

| Code | Meaning |
| --- | --- |
| `GHOSTSCRIPT_LOAD` | The runtime or Wasm asset could not be loaded |
| `GHOSTSCRIPT_INPUT` | A helper received empty data or the PDF header was missing from the first 1024 bytes |
| `GHOSTSCRIPT_EXIT` | Nonzero CLI exit. `GhostscriptExitError` carries exitCode, stdout, stderr and files |
| `GHOSTSCRIPT_OUTPUT` | A helper received no usable output, e.g. a page outside the document |
| `GHOSTSCRIPT_ABORTED` | The caller cancelled using an AbortSignal |
| `GHOSTSCRIPT_TIMEOUT` | The worker deadline expired. The error name remains TimeoutError |
| `GHOSTSCRIPT_RUNTIME` | Worker, filesystem or execution failure |
| `GHOSTSCRIPT_DISPOSED` | A new job was submitted after disposal |

Invalid arguments reject with TypeError or RangeError. Use the raw CLI for inputs that require unusual format detection. An abort or timeout
terminates only the affected worker. The loaded runtime can start another job.
A successful exit can still include warnings. Use `onStderr` to capture them.

The npm root selects a Node.js worker thread under Node.js 20+. Browser-only
self-hosting remains available through `@wasm-zoo/ghostscript/self-hosted`.
Keep Node.js core assets on local file URLs. The Wasm binary is AGPL-3.0-or-later.
