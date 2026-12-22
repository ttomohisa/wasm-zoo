# @wasm-zoo/qpdf

Check, repair, merge and linearize PDFs in a browser Web Worker with QPDF {{upstreamVersion}}.
The package includes TypeScript declarations and the JavaScript and WebAssembly assets.
PDF data stays in the browser. No server-side PDF processor or cross-origin isolation is required.

[Try the playground](https://ttomohisa.github.io/wasm-zoo/qpdf-playground/) · [QPDF CLI reference](https://qpdf.readthedocs.io/en/stable/cli.html)

## Quick start

```sh
npm install @wasm-zoo/qpdf
```

Pass a browser `File` directly. This example rewrites the PDF for fast web viewing and returns a new `Blob`.

```ts
import { load } from "@wasm-zoo/qpdf";

export async function linearize(file: File) {
  const qpdf = await load();
  try {
    const result = await qpdf.exec(["/in.pdf", "--linearize", "/out.pdf"], {
      files: [{ name: "/in.pdf", data: file }],
      outputs: ["/out.pdf"],
      timeoutMs: 60_000
    });
    if (result.exitCode === 3) console.warn(result.stderr);
    const output = result.files[0];
    if (!output) throw new Error("No PDF was produced");
    return new Blob([output.data], { type: "application/pdf" });
  } finally {
    qpdf.dispose();
  }
}
```

The default entry lets Vite and Next.js emit the bundled assets. Call `load()` in the browser.
You can reuse the runtime for multiple jobs. Each `exec()` uses a fresh Worker and in-memory
filesystem, so pass the files needed for each job. Call `dispose()` when finished.

## Next.js App Router

Static imports work during prerendering. Start PDF processing in a Client Component event handler.
This example displays the number of pages without uploading the selected file.

```tsx
"use client";

import { useState } from "react";
import { load } from "@wasm-zoo/qpdf";

export default function PageCount() {
  const [count, setCount] = useState("");
  async function inspect(file: File) {
    const qpdf = await load();
    try {
      const result = await qpdf.exec(["--show-npages", "/in.pdf"], {
        files: [{ name: "/in.pdf", data: file }]
      });
      setCount(result.stdout.trim());
    } finally {
      qpdf.dispose();
    }
  }
  return <>
    <input type="file" accept="application/pdf" onChange={event => {
      const file = event.target.files?.[0];
      if (file) inspect(file).catch(error => setCount(String(error)));
    }} />
    <output>{count}</output>
  </>;
}
```

## Repair a damaged PDF

QPDF can reconstruct some damaged cross-reference tables during a rewrite.
With a loaded runtime and a `File` named `file`, keep the diagnostics and check the rewritten file.

```ts
const repaired = await qpdf.exec(["/damaged.pdf", "/fixed.pdf"], {
  files: [{ name: "/damaged.pdf", data: file }],
  outputs: ["/fixed.pdf"]
});
if (repaired.exitCode === 3) console.warn(repaired.stderr);
const check = await qpdf.exec(["--check", "/fixed.pdf"], { files: repaired.files });
console.log(check.exitCode, check.stdout, check.stderr);
```

A clean structural check cannot guarantee that every page renders correctly.

## Merge or extract pages

```ts
const merged = await qpdf.exec(
  ["--empty", "--pages", "/a.pdf", "/b.pdf", "--", "/merged.pdf"],
  {
    files: [{ name: "/a.pdf", data: firstFile }, { name: "/b.pdf", data: secondFile }],
    outputs: ["/merged.pdf"]
  }
);
const firstTwo = await qpdf.exec(
  ["/merged.pdf", "--pages", ".", "1-2", "--", "/first-two.pdf"],
  { files: merged.files, outputs: ["/first-two.pdf"] }
);
```

## Results and errors in 0.2.0

- `exec(args, options)` resolves with `{ exitCode, stdout, stderr, files }` for exit codes 0 and 3.
  For ordinary rewrites, 3 means completion with warnings. Previously this rejected the promise.
  Check `exitCode` explicitly if your application requires a clean result.
- Other CLI statuses reject with an `Error` carrying the same four fields. Loading failures,
  timeouts and worker errors can lack an exit code. For `--is-encrypted` and `--requires-password`,
  interpret the raw codes using the [QPDF status rules](https://qpdf.readthedocs.io/en/stable/cli.html#exit-status).
- Inputs accept `File`, `Blob`, `ArrayBuffer` and typed arrays. Outputs contain `name` and
  `data` as a `Uint8Array`. Use `outputs` for specific paths or `collectDirs` for generated filenames.
- `onStdout`, `onStderr` and `onLog` receive live messages. `timeoutMs` limits the worker run.
  Large files must fit in browser memory. The worker uses a Blob URL, which must be allowed by your CSP.

## Self-hosting

Serve `browser-qpdf.js`, `qpdf-core.js` and `qpdf-core.wasm` from the same package version under
`/vendor/qpdf/`. The self-hosted entry leaves asset placement to your app.

```ts
import { load } from "@wasm-zoo/qpdf/self-hosted";

const qpdf = await load({ baseUrl: "/vendor/qpdf/" });
try {
  console.log((await qpdf.exec(["--version"])).stdout);
} finally {
  qpdf.dispose();
}
```

This unofficial distribution uses the [{{releaseTag}} browser-full build](https://github.com/ttomohisa/wasm-zoo/releases/tag/{{releaseTag}}).
The package includes the release manifest, provenance, SBOM and license notices.
