# @wasm-zoo/qpdf

Merge, split, extract and repair PDFs locally with QPDF {{upstreamVersion}} in a browser or
Node.js 20+. The package includes TypeScript declarations, JavaScript and WebAssembly.
Browser execution needs no cross-origin isolation.

[Try the playground](https://ttomohisa.github.io/wasm-zoo/qpdf-playground/) · [QPDF CLI reference](https://qpdf.readthedocs.io/en/stable/cli.html)

## Quick start

```sh
npm install {{installSpec}}
```

Upgrading from 0.x or `@neslinesli93/qpdf-wasm`? The [migration guide](./MIGRATION.md)
covers virtual files, CLI status handling and equivalent code examples.

Pass browser files directly to the named operations.

```ts
import { merge, extract } from "@wasm-zoo/qpdf";

export async function firstAndLast(first: File, second: File) {
  const combined = await merge([first, second]);
  const selected = await extract(combined, { pages: "1,z" });
  return new Blob([selected], { type: "application/pdf" });
}
```

## Node.js

The ESM entry automatically selects a Node.js worker thread. `@wasm-zoo/qpdf/node` also
selects this entry explicitly. The same nine operations accept Node.js Buffers and return
the same results as in the browser. No system QPDF installation is required.

```js
import { readFile, writeFile } from "node:fs/promises";
import { merge, pageCount } from "@wasm-zoo/qpdf";

const files = await Promise.all(["a.pdf", "b.pdf"].map(path => readFile(path)));
const combined = await merge(files);
console.log(await pageCount(combined));
await writeFile("merged.pdf", combined);
```

CLI paths are virtual. Supply input bytes via `files` and save returned bytes explicitly.
Node.js stages inputs in MEMFS, including Blob and File data. WORKERFS requires a browser
worker with `FileReaderSync`. Custom core and Wasm URLs on Node.js must be trusted local
`file:` URLs. The core runs as JavaScript with the process's permissions.

## Version 1 API

The stable ESM surface includes the nine operations below, `load`, `isSupported`,
`API_VERSION`, `packageInfo`, `distributionProfile`, `assets`, `QpdfError` and
`QpdfExitError`. The default export groups the same members. The loaded runtime adds
`exec` and `dispose`. The browser-only self-hosted entry exposes operations through
`load()`. The underlying Emscripten factory, worker messages and QPDF diagnostic text
are implementation details. Use error codes and typed result fields for control flow.

## PDF operations

Each function returns a promise. A PDF input can be a `File`, `Blob`, `ArrayBuffer` or typed array.
The output bytes can go straight into the next operation.

| Call | Result |
| --- | --- |
| `merge([first, second])` | One `Uint8Array` with the pages in input order |
| `split(pdf)` | An ordered `Uint8Array[]` with one PDF per page |
| `split(pdf, { pagesPerFile: 3 })` | Groups of up to three consecutive pages |
| `extract(pdf, { pages: "1-3,5,z" })` | A PDF with the requested pages, where `z` is the last page |
| `extract(pdf, { pages: [3, 1, 3] })` | A PDF preserving the given one-based order and repetitions |
| `repair(pdf)` | `{ data: Uint8Array, warnings: string[] }` |
| `encrypt(pdf, { password })` | An AES-256 encrypted PDF |
| `decrypt(pdf, { password })` | A decrypted PDF |
| `linearize(pdf)` | A PDF organized for fast web viewing |
| `pageCount(pdf)` | The number of pages |
| `check(pdf)` | A CLI result with `exitCode`, `stdout`, `stderr` and `files` |

You can pass `timeoutMs`, `onLog`, `onStdout` and `onStderr` in the options object.
Use `onStderr` to capture warnings from operations that return bytes.
For page ranges see [QPDF page selection](https://qpdf.readthedocs.io/en/stable/cli.html#page-selection).
Merging and splitting copy pages into new documents. Document-level features such as bookmarks may be lost.

## Reuse a runtime

For multiple calls, `load()` reuses a worker and compiled Wasm across sequential operations.
Each operation gets fresh Wasm memory and a fresh filesystem. Concurrent operations use
separate workers. One idle worker can stay warm for 30 seconds. Call `dispose()` to release
it immediately. Node.js named helpers share an automatically managed runtime whose idle
worker lets the process exit. Browser named helpers dispose after each call.

```ts
import { load } from "@wasm-zoo/qpdf";

export async function repairAndCheck(file: File) {
  const qpdf = await load();
  try {
    const { data, warnings } = await qpdf.repair(file, { timeoutMs: 60_000 });
    const result = await qpdf.check(data);
    if (result.exitCode === 3) console.warn(result.stderr);
    return { data, warnings, report: result.stdout };
  } finally {
    qpdf.dispose();
  }
}
```

QPDF can reconstruct some damaged cross-reference tables. A clean structural check
cannot guarantee that every page renders correctly.

## Passwords

```ts
import { encrypt, decrypt } from "@wasm-zoo/qpdf";

const locked = await encrypt(file, { password, bits: 256 });
const originalPages = await decrypt(locked, { password });
```

The high-level encryption API accepts only 256-bit AES. Supply a non-empty password
of up to 127 UTF-8 bytes. A distinct `ownerPassword` is optional. If omitted,
the wrapper generates a random owner password and discards it. Decrypt protected
inputs before passing them to other operations. A wrong password rejects the promise.

## Next.js App Router

Vite and Next.js can emit the bundled assets. Static imports work during prerendering.
Start PDF processing in a Client Component event handler.

```tsx
"use client";

import { useState } from "react";
import { pageCount } from "@wasm-zoo/qpdf";

export default function PageCount() {
  const [count, setCount] = useState("");
  return <>
    <input type="file" accept="application/pdf" onChange={event => {
      const file = event.target.files?.[0];
      if (file) pageCount(file).then(n => setCount(String(n))).catch(error => setCount(String(error)));
    }} />
    <output>{count}</output>
  </>;
}
```

## Large PDFs

Pass a `File` or `Blob` directly to keep the initial read off the main thread. In browsers,
`auto` reads inputs of 8 MiB or more on demand through WORKERFS. Smaller
inputs, buffers, typed arrays and `--replace-input` use MEMFS. Older cores and workers without
`FileReaderSync` also use MEMFS in auto mode.

```ts
const count = await qpdf.pageCount(file, {
  inputMode: "auto",
  onInput: ({ name, size, mode }) => console.log(name, size, mode)
});
```

All operations and `exec` accept these options. Use `"memfs"` for writable inputs or
`"workerfs"` to require read-only mounting of every Blob or File, even small ones.
The latter throws when unavailable or used with `--replace-input`. Byte arrays always use MEMFS.
Outputs and QPDF working data still consume memory. For large documents, extract a page range
at a time to limit the amount of output held at once.

## CLI results and errors

```ts
const result = await qpdf.exec(["/in.pdf", "--linearize", "/out.pdf"], {
  files: [{ name: "/in.pdf", data: file }],
  outputs: ["/out.pdf"]
});
```

- `exec(args, options)` resolves with `{ exitCode, stdout, stderr, files }` for exit codes 0 and 3.
  For ordinary rewrites, 3 means completion with warnings.
- Other CLI statuses reject with a `QpdfExitError` carrying the same four fields. Loading failures,
  timeouts and worker errors can lack an exit code. For `--is-encrypted` and `--requires-password`,
  interpret the raw codes using the [QPDF status rules](https://qpdf.readthedocs.io/en/stable/cli.html#exit-status).
- Use `outputs` for specific paths or `collectDirs` for generated filenames. Files have a `name` and
  a `Uint8Array` in `data`. Large files must fit in browser memory. The worker uses a Blob URL,
  which must be allowed by your CSP.

Inspect `error.code` on `QpdfError` for [stable error codes](./MIGRATION.md#stable-error-handling).
Use integer `timeoutMs` values between 0 and 2147483647. Zero disables the worker deadline.
`dispose()` is idempotent. Work that has already started can finish, and new calls reject.

## Self-hosting

Serve `browser-qpdf.js`, `qpdf-core.js` and `qpdf-core.wasm` from the same package version under
`/vendor/qpdf/`. The self-hosted entry exposes PDF operations on the loaded runtime.

```ts
import { load } from "@wasm-zoo/qpdf/self-hosted";

const qpdf = await load({ baseUrl: "/vendor/qpdf/" });
try {
  console.log(await qpdf.pageCount(file));
} finally {
  qpdf.dispose();
}
```

This unofficial distribution uses {{sourceBuild}}.
The package includes the build manifest, provenance, SBOM and license notices.
