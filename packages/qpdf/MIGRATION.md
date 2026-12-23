# Migrating to @wasm-zoo/qpdf 1.0

Version 1 keeps the nine PDF operations, the low-level CLI, and the Consumer API v1
runtime. Browser and Node.js 20+ applications can share the same ESM imports. The
package includes the JS factory, Wasm and declarations. When testing a local candidate,
install its tarball from the project directory.

```sh
npm install ./wasm-zoo-qpdf-1.0.0.tgz
```

## From @neslinesli93/qpdf-wasm

The [original package](https://github.com/neslinesli93/qpdf-wasm) gives the caller an
Emscripten module. The Zoo API accepts bytes or browser files and returns the requested
results. An import rename alone is insufficient.

| Existing code | Version 1 |
| --- | --- |
| `createModule({ locateFile })` | `await load()` with bundled assets |
| `module.FS.writeFile(path, bytes)` | `files: [{ name: path, data: bytes }]` in the same call |
| `module.callMain(args)` | `await runtime.exec(args, options)` |
| `module.FS.readFile(path)` | Include `path` in `outputs` and read `result.files` |
| `FS.mkdir` and directory scans | `dirs` and `collectDirs`, or `split()` |
| `FS.mount(WORKERFS, ...)` | Pass a browser File or Blob with `inputMode: "workerfs"` |
| `print` and `printErr` | `onStdout`, `onStderr` and collected `stdout`, `stderr` |
| `FS.unlink` and `FS.unmount` | Each invocation starts with a fresh filesystem |

### Extract the first two pages

An existing JavaScript call might look like this, with `wasmUrl` supplied by the app.

```js
import createModule from "@neslinesli93/qpdf-wasm";

const module = await createModule({ locateFile: () => wasmUrl, noInitialRun: true });
module.FS.writeFile("/in.pdf", bytes);
const status = module.callMain(["/in.pdf", "--pages", ".", "1-2", "--", "/out.pdf"]);
if (status !== 0 && status !== 3) throw new Error("PDF extraction failed");
const selected = module.FS.readFile("/out.pdf");
```

With version 1 the equivalent operation is asynchronous.

```js
import { extract } from "@wasm-zoo/qpdf";

const selected = await extract(bytes, { pages: "1-2" });
```

For arbitrary flags and explicit warnings, keep the CLI arguments. This example passes
the first output into the next operation because virtual paths last for one call.

```js
import { load, QpdfExitError } from "@wasm-zoo/qpdf";

export async function selectAndCheck(bytes) {
  const runtime = await load();
  try {
    const result = await runtime.exec(
      ["/in.pdf", "--pages", ".", "1-2", "--", "/out.pdf"],
      { files: [{ name: "/in.pdf", data: bytes }], outputs: ["/out.pdf"] }
    );
    if (result.exitCode === 3) console.warn(result.stderr);
    const selected = result.files[0].data;
    await runtime.check(selected);
    return selected;
  } catch (error) {
    if (error instanceof QpdfExitError) console.error(error.exitCode, error.stderr);
    throw error;
  } finally {
    runtime.dispose();
  }
}
```

Use `load()` once for a batch. The runtime can reuse the worker and compiled Wasm.
It accepts independent concurrent jobs. Limit concurrency when outputs are large.
There is no public mutable `FS` or synchronous `callMain`. Keep the original dependency
until calls that need persistent filesystem state have been converted.

## From @wasm-zoo/qpdf 0.x

| Starting version | What to check |
| --- | --- |
| 0.1.x | Inspect `exitCode` and `stderr`. CLI statuses 0 and 3 resolve. Other statuses reject with a `QpdfExitError`. For status queries such as `--requires-password`, 3 has a command-specific meaning. |
| 0.2.x | Existing `exec` calls still work. Switch common commands to the nine helpers as needed. |
| 0.3.x | Pass browser Files directly to use automatic WORKERFS reads from 8 MiB. For writable inputs choose `memfs`. |
| 0.4.x | Node.js selects a worker thread through the package root. Use `@wasm-zoo/qpdf/self-hosted` for the browser-only loader. |
| 0.5.x | Replace string matching on error messages with `error.code`. Use unique input names, NUL-free string arguments, and integer timeouts from 0 through 2147483647 ms. Zero disables the timer. |

In Node.js, read files into Buffers using `node:fs/promises`. CLI paths always refer to
virtual files. Node.js uses MEMFS and cannot mount browser WORKERFS. To save a returned
`Uint8Array`, pass it directly to `writeFile`. In browsers use `new Blob([bytes], { type: "application/pdf" })`.
Serve matching versions of the wrapper, core JS and Wasm together when self-hosting.
Keep any old bundler shims still required by other dependencies.

## Stable error handling

The ESM entry points expose `QpdfError` and its subclass `QpdfExitError`.
Check `instanceof QpdfExitError` before the base class to access CLI diagnostics.

| Code | Meaning |
| --- | --- |
| `QPDF_LOAD` | Unsupported environment or failure while loading assets |
| `QPDF_EXIT` | CLI failure with `exitCode`, `stdout`, `stderr` and `files` |
| `QPDF_TIMEOUT` | Worker deadline exceeded, with `name === "TimeoutError"` |
| `QPDF_DISPOSED` | A disposed runtime was called |
| `QPDF_RUNTIME` | Worker execution, initialization or filesystem failure |
| `QPDF_OUTPUT` | A helper did not receive its expected output |

Invalid input types or ranges reject with `TypeError` or `RangeError`. Successful
`check` and `exec` return `QpdfSuccess`, assignable to the existing `QpdfResult` type.
Use the [API reference](./README.md) for operation signatures and examples.
