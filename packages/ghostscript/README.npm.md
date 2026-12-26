# @wasm-zoo/ghostscript

Render PDF pages, compress PDFs and convert PostScript locally with **Ghostscript {{upstreamVersion}}**.
Browsers and Node.js 20+ use the same ESM imports. The package includes
the Wasm binary and declarations for TypeScript 5.7+. No native Ghostscript installation, upload service or cross-origin
isolation is required.

[Try Ghostscript in the browser](https://ttomohisa.github.io/wasm-zoo/ghostscript-playground/) ·
[Migration from 0.7, jspawn or okathira](./MIGRATION.md) ·
[Ghostscript CLI reference](https://ghostscript.readthedocs.io/en/latest/Use.html)

**License** — The bundled Ghostscript binary is AGPL-3.0-or-later. Review the
[upstream licensing options](https://www.ghostscript.com/licensing/) before distribution
or network deployment. This is an unofficial distribution.

```sh
npm install {{installSpec}}
```

## Version 1 API

The nine operations below are available as named exports, on the default
export and on a runtime returned by `load()`. The public contract also includes
`exec`, `dispose`, the option and result types, and the documented error codes.
Use `GhostscriptExitError` to read a failed CLI command's output and
`GhostscriptError.code` to handle other execution failures. See the
[version 1 compatibility guide](./MIGRATION.md#version-1-compatibility).

## Render a page in a browser

```ts
import { renderPage } from "@wasm-zoo/ghostscript";

export async function preview(file: File) {
  const png = await renderPage(file, { page: 1, dpi: 96, timeoutMs: 30_000 });
  return new Blob([png], { type: "image/png" });
}
```

Vite and Next.js can emit the bundled assets. In the Next.js App Router, call the
browser API from a Client Component event handler. Both browser entries also work
in dedicated module workers that can create nested Web Workers. A Content Security Policy must
permit the worker's Blob URL, the core script and WebAssembly compilation. Serve
the Wasm as `application/wasm` to allow streaming compilation.

## Compress a PDF in Node.js

```js
import { readFile, writeFile } from "node:fs/promises";
import { compressPdf } from "@wasm-zoo/ghostscript";

const original = await readFile("scan.pdf");
const smaller = await compressPdf(original, { preset: "ebook" });
if (smaller.length < original.length) await writeFile("compressed.pdf", smaller);
```

The default import path selects the browser or Node.js adapter automatically.
Node.js also has an explicit `@wasm-zoo/ghostscript/node` entry. The CLI sees
only virtual files. Read and write host paths in your application.

## Operations

Every function returns a promise. Pass a File, Blob, ArrayBuffer, typed array
or Node.js Buffer. Typed arrays are copied over the selected byte range only.
The caller's buffer stays usable. Helpers reject empty inputs. PDF helpers
look for a `%PDF-` header starting within the first 1024 bytes. A matching
header does not establish document safety.

| Call | Result |
| --- | --- |
| `renderPage(pdf, { page: 2, dpi: 150 })` | One PNG as a Uint8Array. Defaults to page 1 |
| `renderPages(pdf, { firstPage: 2, lastPage: 4, format: "jpeg", jpegQuality: 85 })` | An ordered Uint8Array array, one image per page |
| `compressPdf(pdf, { preset: "screen" })` | Rewritten PDF bytes |
| `grayscalePdf(pdf)` | PDF bytes using grayscale color conversion |
| `rasterizePdf(pdf, { dpi: 150 })` | Image-only PDF bytes. Text will no longer be selectable |
| `postscriptToPdf(ps)` | PDF bytes. Set `epsCrop: true` to use an EPS bounding box |
| `pdfToPostscript(pdf)` | PostScript bytes from ps2write |
| `extractText(pdf)` | A UTF-8 string from txtwrite. Image-only scans require separate OCR |
| `pageCount(pdf)` | The number of pages |

Page numbers start at 1. Ranges include both endpoints and default to the entire
document. Formats are `png` (default), `jpeg`, `bmp` and `tiff`. JPEG quality
is an integer from 1 to 100. Rendering defaults to 150 dpi and accepts 1–2400 dpi.
All selected pages are returned together. Use short ranges to limit peak memory.

Ghostscript's [PDFSETTINGS presets](https://ghostscript.readthedocs.io/en/latest/VectorDevices.html)
are `screen`, `ebook` (default here), `printer`, `prepress` and `default`.
Rewriting can reduce image quality, change document features, invalidate signatures
or increase file size. Keep the original and check the result. For structural PDF
operations such as lossless page selection, see [@wasm-zoo/qpdf](https://www.npmjs.com/package/@wasm-zoo/qpdf).

## Render selected pages with QPDF

For nonconsecutive pages, install `@wasm-zoo/qpdf` separately. Select pages
in the desired order, then pass the result straight to Ghostscript. The
following example renders the last page and the first page in a single job.
For a consecutive range use `renderPages` directly.

```ts
import { extract } from "@wasm-zoo/qpdf";
import { renderPages } from "@wasm-zoo/ghostscript";

export async function coverProofs(file: File) {
  const covers = await extract(file, { pages: "z,1" });
  return renderPages(covers, { dpi: 72, timeoutMs: 30_000 });
}
```

## Reuse a worker

```ts
import { load } from "@wasm-zoo/ghostscript";

export async function thumbnails(file: File, signal: AbortSignal) {
  const gs = await load();
  try {
    const count = await gs.pageCount(file, { signal });
    return await gs.renderPages(file, {
      lastPage: Math.min(4, count), dpi: 72, signal, timeoutMs: 60_000,
      onInput: ({ size, mode }) => console.log(size, mode)
    });
  } finally {
    gs.dispose();
  }
}
```

Calling methods on a loaded runtime reuses compiled code across sequential jobs.
Each call gets a fresh interpreter and filesystem. Concurrent jobs run in separate
workers. One idle worker can stay warm for 30 seconds. `dispose()` is idempotent
and releases it immediately. Already running jobs may finish. Named helpers share a runtime
that expires after 30 idle seconds. An idle Node.js worker lets the process exit.

In browsers, `inputMode: "auto"` usually reads File and Blob inputs of at least
8 MiB on demand through WORKERFS when available. For a single whole-document
rewrite or text extraction, the threshold is 32 MiB. A single asynchronous
copy is often faster when every page will be read. Use `"workerfs"` to require that mode
for Blobs and Files, or `"memfs"` for writable copies. Byte arrays always use
MEMFS. Node.js uses MEMFS and rejects forced WORKERFS for Blobs. Output bytes,
the interpreter and decoded images still need memory. The default profile
starts at 20 MiB of Wasm memory and grows on demand. It does not include Tesseract OCR.
TypeScript projects can use `moduleResolution: "bundler"` or `"NodeNext"`.

On a 64-page, 118 MB test PDF, the automatic mode read 23 kB to count pages
and 2.4 MB to render the final page at 144 dpi. These are bytes read through
the browser File APIs. Layout, compression and shared resources affect how
much of a document Ghostscript needs. See the [browser measurements and test
inputs](https://github.com/ttomohisa/wasm-zoo/blob/main/builders/ghostscript/docs/BENCHMARKS.md).

## CLI and diagnostics

```js
import { load, GhostscriptExitError } from "@wasm-zoo/ghostscript";

const gs = await load();
try {
  const result = await gs.exec([
    "-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=pnggray", "-r96",
    "-sOutputFile=/out/page-%d.png", "/input.pdf"
  ], {
    files: [{ name: "/input.pdf", data: pdfBytes }],
    dirs: ["/out"], collectDirs: ["/out"], timeoutMs: 30_000
  });
  console.log(result.exitCode, result.files);
} catch (error) {
  if (error instanceof GhostscriptExitError) console.error(error.stdout, error.stderr);
  throw error;
} finally {
  gs.dispose();
}
```

Use `outputs` for known paths or `collectDirs` for generated filenames.
A successful `exec` resolves with `{ exitCode: 0, stdout, stderr, files }`.
Each file has a `name` and Uint8Array `data`. Nonzero exits reject with the same
fields, including available partial files. See [errors and migration](./MIGRATION.md).

All operations accept `onLog`, `onStdout`, `onStderr`, `onInput`, `signal` and
`timeoutMs`. The worker deadline is an integer from 0 to 2147483647 milliseconds.
Zero disables it. PostScript is executable code. Keep CLI flags under application
control, use trusted asset URLs and set deadlines for untrusted documents.

## Self-hosting

Serve `browser-ghostscript.js`, `gs-core.js` and `gs-core.wasm` together.

```js
import { load } from "@wasm-zoo/ghostscript/self-hosted";

const gs = await load({ baseUrl: "/vendor/ghostscript/" });
try {
  console.log(await gs.pageCount(file));
} finally {
  gs.dispose();
}
```

This package uses {{sourceBuild}}. The binary's license, third-party notices,
build manifest, provenance and SBOM are included. In the installed package,
see `THIRD-PARTY-LICENSES/ACKNOWLEDGMENTS.txt` and
`THIRD-PARTY-LICENSES/Resource_CMap-NOTICES.txt`. Published GitHub Releases
include the corresponding source archive and build recipe. Use the build link
above to download the matching source archive named `ghostscript-sources-*.tar.gz`.
