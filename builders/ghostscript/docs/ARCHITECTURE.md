# Ghostscript runtime

The npm browser and Node.js entries expose the same nine typed operations
and `exec(args, options)`. The browser `wasm-zoo.mjs` entry exposes these
operations on a loaded runtime. The classic `WasmZooGhostscript.loadHosted`
entry retains the CLI interface.

Browser callers can be documents or dedicated module workers with nested
worker support. The npm entry imports its bridge directly. A self-hosted
caller loads the bridge by script element in a document or by module import
in a worker. The interpreter itself always runs in a separate job worker.

## Lifecycle

1. The bundled browser entry compiles the Wasm while downloading it when
   the server supplies `application/wasm`. A generic MIME type uses buffered
   compilation. A custom browser launcher can still receive raw Wasm bytes
   for compatibility with earlier builds. Node.js reads local file URLs.
2. Each job exclusively takes an idle worker or starts a new one. Compiled
   modules can be shared across concurrent workers. Each invocation creates
   a new Emscripten module, Wasm instance, memory, interpreter and filesystem.
3. The worker stages inputs, runs the upstream `gs` CLI through `callMain`
   and transfers requested outputs. The requester keeps its original buffers.
   The worker captures both output streams and can report lines as they arrive.
4. One successful worker can stay idle for 30 seconds. An exit error, a
   callback failure, an abort or a timeout terminates the affected worker.
   The next job can use the same loaded runtime. `dispose()` releases idle
   resources and prevents new calls. Running jobs can finish.
5. Named npm functions share an in-flight load and release their runtime after
   30 idle seconds. Cancelling one waiter leaves other callers active. Idle
   timers and worker threads do not keep a Node.js process alive.

WebKit can report a closed worker while a tight Wasm loop continues to
run. The build enables Ghostscript's interrupt hook in the PostScript
interpreter. Each time slice dispatches a local worker event, giving the
browser a chance to act on a pending termination. The Playground test waits
for a running loop to print a marker, cancels it and reacquires a Web Lock
held by its worker. Long operations inside a single native operator can
still delay shutdown. A deadline bounds the caller's wait for the worker.

## File handling and memory

Typed arrays and ArrayBuffers use MEMFS. Only the submitted view is copied,
including for pooled Node.js Buffers. Browsers can mount read-only File and
Blob inputs through Emscripten WORKERFS. Auto mode normally uses it for files
of at least 8 MiB when the core and FileReaderSync support it. For a single
input with `pdfwrite`, `ps2write`, `pdfimage24` or `txtwrite` and no FirstPage,
LastPage or PageList, the threshold is 32 MiB. In this case an asynchronous
copy can be faster than many synchronous reads. Explicit input modes override
both thresholds. Node.js uses MEMFS.

Ghostscript alternates between sparse object lookups and sequential reads.
A single read-ahead window per mounted job tracks the file and byte range.
After a seek it reads at least 8 KiB where available. A continuing stream
expands the read to 512 KiB. Large requests bypass the window. Private mount
names and virtual symlinks let files with identical original names coexist
with writable output paths. PDF helpers also inspect a small header prefix.

The initial Wasm memory is 20 MiB. Growth up to 2 GiB depends on the engine
and device. Decoded pixels, intermediate files and collected pages can still
exhaust memory. Prefer limited page ranges and avoid unbounded concurrency.

## Trust boundary

Workers isolate jobs and keep the page responsive. PostScript is executable
code. Use trusted launcher URLs, keep CLI arguments under application control
and bound processing time. The helpers use fixed paths and devices and enable
`-dSAFER`. An input header check cannot establish document safety. The
browser profile requires neither SharedArrayBuffer nor cross-origin isolation.
