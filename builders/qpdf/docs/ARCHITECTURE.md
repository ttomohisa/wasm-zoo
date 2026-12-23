# QPDF browser and Node.js architecture

Both the high-level PDF operations and `exec` run the upstream QPDF CLI.

```text
browser app -> wasm-zoo.mjs -> browser-qpdf.js -> Web Worker
Node.js app -> node.mjs     -> browser-qpdf.js -> worker_threads
  File / Blob ----------------------------------> WORKERFS or MEMFS
  ArrayBuffer / typed array --------------------> MEMFS
                                                  qpdf-core.js / qpdf-core.wasm
  Uint8Array <----------------------------------- MEMFS output
```

The official source archive is SHA-256 verified before compilation. The release tag's peeled exact Git commit is checked independently. The first profile is deliberately single-threaded. wasm-native exceptions are enabled because QPDF uses C++ exceptions for error propagation.

## Worker lifetime

The npm entry selects the browser or Node.js adapter through conditional exports.
Both use the same CLI adapter, Wasm binary and worker program. A runtime keeps at most
one idle worker for 30 seconds. A busy worker never receives a second job. Timeouts,
worker errors and failed CLI runs discard the affected worker. Node.js releases event
loop references to both the idle thread and its timer.

The first request sends Wasm bytes and loads the factory. The worker caches a compiled
`WebAssembly.Module` and instantiates it again for every call. This isolates the heap,
filesystem and CLI state. Older self-hosted browser cores can still use `wasmBinary`.

## Memory and file access

The browser sends File and Blob objects directly to the worker. In `auto` mode the worker
mounts inputs of at least 8 MiB when the core exports WORKERFS and the worker supports
`FileReaderSync`. The mount uses numbered files with symlinks at the requested CLI paths.
This allows duplicate original file names and writable outputs in the same directory.
The worker reads ranges as QPDF seeks through the file. A full rewrite can still read every byte.

Smaller inputs and `--replace-input` use writable MEMFS by default. For byte arrays the
caller retains its buffer and only the selected view is copied for transfer. The worker
transfers the result of `FS.readFile` to the caller. Node.js Buffers follow the same path,
including slices backed by a shared Buffer pool. Node.js uses MEMFS for all inputs.

The Wasm heap starts at 32 MiB and can grow to 2 GiB. Browser and device limits apply.
MEMFS output storage, returned arrays, and QPDF working data all contribute to peak
memory. Splitting a PDF returns every part together. For bounded output, call `extract`
on successive page ranges and release each result before requesting the next.

## Size regression checks

The development core uses `-Oz -flto`. The build checks budgets of 1,550,000 bytes
for the Wasm file and 560,000 bytes for its gzip artifact. With QPDF 12.4.4 and Emscripten
6.0.8 the measured sizes were as follows.

| Artifact | npm 0.3.0 core | 0.4.0 through 1.0.0 cores |
| --- | ---: | ---: |
| Wasm | 2,210,387 | 1,399,195 |
| Wasm gzip (manifest) | 678,605 | 506,146 |
