# QPDF WebAssembly for browsers and Node.js

QPDF is the first package added through the WASM Zoo v0.17 Package Onboarding Contract.

It compiles the **upstream QPDF 12.4.4 CLI** to browser WebAssembly from the official GitHub Release source archive. The archive SHA-256, the signed release tag's peeled commit and the Emscripten toolchain are pinned independently.

The reviewed package release is `qpdf-v1.0.0`. Upstream candidate builds and npm publication follow separate review workflows.

## Reviewed pins

- QPDF: 12.4.4 / `v12.4.4`
- exact QPDF commit: `007cd91a12f33407b403da68f8610afaf9eefca5`
- official source archive SHA-256: `a01a144904e591f075ffb9e9e559efb52996279badd88ac46d662d3bbc5e36ef`
- Emscripten: 6.0.8 / exact commit `aeb67926e7de656da38bc807d83050af93578758`
- Zoo builder: 1.0.0
- Emscripten port zlib: 1.3.2, pinned source SHA-512
- Emscripten port libjpeg: 9f, pinned source SHA-512

## Local 1.0.0 build

See the [migration guide](../../packages/qpdf/MIGRATION.md) and
[comparison with @neslinesli93/qpdf-wasm](docs/BENCHMARKS.md).

Run these commands from the repository root to create a private, installable tarball.

```powershell
./builders/qpdf/scripts/build.ps1 browser-full -Development
npm run npm:qpdf:dev
```

On Linux, use `./builders/qpdf/build.sh browser-full --development` for the first step.
Install the result in a test project with `npm install /path/to/artifacts/qpdf/wasm-zoo-qpdf-1.0.0.tgz`.
To test the same tarball in Vite, set `WASM_ZOO_NPM_PACKAGE_SPEC` to its absolute path and
run `npm run npm:smoke:qpdf -- --development true --browser chromium`. Firefox and WebKit
can be selected with `--browser firefox` and `--browser webkit`.

## Browser and Node.js runtimes

`browser-full` runs the upstream QPDF CLI in a Web Worker or Node.js worker thread with native crypto,
Emscripten zlib/libjpeg ports and Wasm exceptions. The development build supports WORKERFS
for read-only File and Blob inputs and MEMFS for writable files. See [architecture](docs/ARCHITECTURE.md)
for memory limits and [the API guide](../../packages/qpdf/README.npm.md#large-pdfs) for input options.

Copy `tests/next` to a temporary directory and install the local tarball there with
`npm install --no-save --ignore-scripts /path/to/wasm-zoo-qpdf-1.0.0.tgz`.
Run `node --test api.test.mjs node.test.mjs` for Node.js tests. With Playwright Chromium installed,
`npm test` also checks browser exports, TypeScript and both Next.js bundlers.
Run `node benchmark.mjs /path/to/unpacked/previous/package` to measure repeated
page counts of the same one-page PDF after five warmups. The script reports the median
and 95th percentile over 51 calls to each loaded runtime.

## Build

```powershell
./scripts/build.ps1 browser-full
```

or:

```bash
./build.sh browser-full
```

A successful build checks the Wasm size budget and runs a Chromium smoke test covering the
version, structural validation, linearization, AES-256 round-trip, mixed inputs, a 600 MiB
page count and a 128 MiB rewrite. It then emits Zoo provenance and CycloneDX metadata.

## Release rehearsal

Normal QPDF pull-request CI prepares the complete reviewed release handoff after the real Chromium smoke test, without publishing it. The rehearsal verifies the exact QPDF, zlib and libjpeg source archives, includes immutable Emscripten port recipe/header snapshots in corresponding source, creates deterministic binary/source assets, emits provenance/SBOM/checksums, and uploads the handoff as a temporary Actions artifact for review.

Every future promotion still requires human review/merge and a human-created package tag. Automation never creates the tag, GitHub Release, or npm publication.
