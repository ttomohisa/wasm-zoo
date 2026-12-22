# @wasm-zoo/qpdf

Merge, split, extract and repair PDFs in a browser Web Worker with QPDF {{upstreamVersion}}.
PDF data stays in the browser. The package includes TypeScript declarations and the JS and WASM
assets. No server-side PDF processor or cross-origin isolation is required.

[Try the playground](https://ttomohisa.github.io/wasm-zoo/qpdf-playground/) · [QPDF CLI reference](https://qpdf.readthedocs.io/en/stable/cli.html)

## Quick start

```sh
npm install @wasm-zoo/qpdf
```

Pass browser files directly. The functions load QPDF and release their runtime automatically.

```ts
import { merge, extract } from "@wasm-zoo/qpdf";

export async function firstAndLast(first: File, second: File) {
  const combined = await merge([first, second]);
  const selected = await extract(combined, { pages: "1,z" });
  return new Blob([selected], { type: "application/pdf" });
}
```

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

For multiple calls, `load()` lets you reuse the downloaded WASM bytes. Each operation runs
in its own Worker with a fresh in-memory filesystem. The low-level `exec()` API remains available.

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

## CLI results and errors

```ts
const result = await qpdf.exec(["/in.pdf", "--linearize", "/out.pdf"], {
  files: [{ name: "/in.pdf", data: file }],
  outputs: ["/out.pdf"]
});
```

- `exec(args, options)` resolves with `{ exitCode, stdout, stderr, files }` for exit codes 0 and 3.
  For ordinary rewrites, 3 means completion with warnings.
- Other CLI statuses reject with an `Error` carrying the same four fields. Loading failures,
  timeouts and worker errors can lack an exit code. For `--is-encrypted` and `--requires-password`,
  interpret the raw codes using the [QPDF status rules](https://qpdf.readthedocs.io/en/stable/cli.html#exit-status).
- Use `outputs` for specific paths or `collectDirs` for generated filenames. Files have a `name` and
  a `Uint8Array` in `data`. Large files must fit in browser memory. The worker uses a Blob URL,
  which must be allowed by your CSP.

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

This unofficial distribution uses the [{{releaseTag}} browser-full build](https://github.com/ttomohisa/wasm-zoo/releases/tag/{{releaseTag}}).
The package includes the release manifest, provenance, SBOM and license notices.
