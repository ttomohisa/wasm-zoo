# npm distribution

WASM Zoo v0.12.0 introduced npm distribution with `@wasm-zoo/jq`; v0.13.0 completed the original six-package rollout. WASM Zoo v0.15.0 records the separately reviewed and manually published seventh npm distribution, `@wasm-zoo/zstd@0.3.0`. The v0.17 QPDF rollout uses a separately reviewed prepublication canary derived from immutable `qpdf-v0.1.0`; that exact tarball is now the eighth public npm distribution. Brotli completed the same immutable-Release canary path and is now the ninth public npm distribution as `@wasm-zoo/brotli@0.1.0`, bound to the exact reviewed tarball by Registry SHA-1.

## Brotli Phase 4A (completed): immutable Release npm canary

`@wasm-zoo/brotli@0.1.0` is prepared only from the immutable `brotli-v0.1.0` / `brotli-browser-full-1.2.0-zoo-0.1.0.zip` Release identity. The canary downloads all Release assets, verifies `SHA256SUMS.txt`, checks the exact Google Brotli 1.2.0 commit, Zoo builder 0.1.0, Emscripten 6.0.8, patch-zero upstream CMake CLI identity, provenance, CycloneDX SBOM and MIT license notice, then overlays only the reviewed npm wrapper files.

The packed tarball passed the real upstream CLI through a Vite production build in Chromium, Firefox and WebKit. Each browser performed quality-11 compression, Brotli integrity-test mode and byte-identical decompression. The workflow sets `WASM_ZOO_NPM_PACKAGE_SPEC` explicitly, so the shared smoke runner permits `npm.status: canary` only for that local reviewed tarball; Registry-backed smoke remains restricted to `published` packages.

Phase 4A itself had **no Registry write**. `.github/workflows/npm-brotli-canary.yml` contains neither `npm publish` nor `npm stage publish`; the exact reviewed tarball was published only afterward by the human maintainer.

| npm package | npm version | upstream | Zoo builder | source Release | state |
| --- | ---: | ---: | ---: | --- | --- |
| `@wasm-zoo/brotli` | `0.1.0` | Brotli 1.2.0 | `0.1.0` | `brotli-v0.1.0` / `browser-full` | published |

## Brotli Phase 4B (completed): published npm and 27-cell Registry Lab

`@wasm-zoo/brotli@0.1.0` was manually published from the exact immutable `brotli-v0.1.0` Phase 4A tarball after Chromium, Firefox and WebKit all passed the real quality-11 compression, integrity-test and byte-identical decompression operation. The reviewed Registry `dist.shasum` is `6d66df90e8d472e5f2e24e1c1c1ec547ea6923a7`.

The first publication was performed locally with npm Registry-generated provenance disabled because that provenance mode is not available from an ordinary local CLI provider. The package still bundles the independently reviewed CI `provenance.json` (in-toto/SLSA Provenance v1) and CycloneDX 1.6 SBOM from the immutable GitHub Release-derived distribution.

With `npm.status: published`, Brotli is selected automatically by the manifest-driven npm package resolver as a single-threaded `browser-full` distribution. Registry-backed smoke verifies the recorded SHA-1 before installation, and the Cross-browser Lab expands from eight packages / 24 browser-operation cells to **nine packages / 27 cells** without a package-name allowlist edit.

## Zstandard Phase 4B (completed): published npm and verified Registry browser operations

`@wasm-zoo/zstd@0.3.0` was manually published to the public npm Registry from the immutable `zstd-v0.3.0` GitHub Release-derived **browser-full original upstream CLI** tarball verified by Phase 4A. The npm Registry `dist.shasum` is `29add1aaf6ab0c3e9a3d538166a51a3f70cefa99`, matching the reviewed artifact. The GitHub Release keeps the distinct `browser-core` library; npm does **not** replace the CLI with browser-core.

The first publication used the reviewed tarball in the maintainer's local environment. Do not claim an npm Registry-generated build-environment provenance attestation for this manually uploaded release. The package still includes the immutable Release's independently verified `provenance.json` (in-toto/SLSA Provenance v1), CycloneDX SBOM, official-source license and the reviewed runtime overlays; these files must not be confused with an npm Registry-generated provenance attestation.

The existing `npm-zstd-canary.yml` remains a **read-only immutable Release packaging regression** workflow: it downloads/checks every Release checksum, repacks without publishing and runs the exact local tarball through real Vite Chromium/Firefox/WebKit tests. Independently, `npm-package-smoke.yml` keeps a manifest-derived published package as a real Registry + Vite/Chromium baseline. The full `cross-browser-compat.yml` resolves every available `npm.status: published` package from reviewed manifests and uses the real Registry version in all three engines, verifying recorded `dist.shasum` identities before installation when present. The public dashboard accepts only complete fresh verified main evidence, never PR-only or older partial evidence.

Future npm versions use the automated follow-up described below, with separate PR review and Trusted Publisher staged publishing. Upstream candidate automation may prepare review-only package promotion PRs, including libvips only after its complete adapter bundle is resolved to immutable commits, but it never publishes npm. Registry publication remains a separate reviewed action from package promotion.

## Manifest-driven package membership

The package manifests are the source of truth for npm operational membership. `scripts/npm-package-set.mjs` selects every available package whose `npm.status` is `published`, resolves its selected `npm.profile`, and classifies the distribution as single-threaded or threaded from that profile's runtime requirements.

As a result:

- `publish-npm.yml` accepts a slug and validates it against manifest metadata instead of maintaining an eight-package choice list;
- the Cross-browser Lab derives both job matrices from the same manifest set;
- the public compatibility publisher derives its expected package/result set from the same resolver;
- package-specific real-operation fixtures remain explicit in `scripts/smoke-npm-package.mjs` and are still required by onboarding checks.

This removes package-name enrollment edits without weakening package-specific runtime, licensing, source-identity or release contracts.

## Release Health npm alignment

`scripts/check-release-health.mjs` now queries the public npm Registry for each reviewed `npm.status: published` package and records the result next to the package Release health. The source Release identity is derived from `npm.source` when an npm package is intentionally pinned to an older immutable Release, otherwise from the current reviewed package Release/profile.

The resulting `site/release-health.json` records:

- reviewed npm package + expected version;
- live Registry presence of that exact version;
- Registry `latest` version;
- live `dist.shasum` SHA-1 (plus comparison to a recorded manifest SHA-1 when present);
- source Release tag and source asset;
- current package Release tag;
- `updatePending` and `intentionalPin` state.

Operational classification is fail-closed:

- **Published/current** — reviewed version exists on npm and its source Release matches the current package Release;
- **Registry update pending** — the reviewed npm version has been advanced in the promotion metadata but is not yet public;
- **Pinned / separate npm review** — the package Release advanced while `keepNpmPinned` intentionally keeps npm bound to the previous immutable Release (all nine published packages);
- **Error** — recorded Registry SHA-1 mismatch or non-policy source-release drift;
- **Unknown** — Registry inspection was unavailable, which does not invent a healthy result.

The dashboard therefore makes the GitHub Release ↔ npm lag visible without turning the separate npm approval boundary into automatic publication.

## Distribution contract

An npm package is not a second native/WebAssembly build. `scripts/prepare-npm-package.mjs` reads each package's `npm` metadata, starts from the immutable binary ZIP declared by the selected Zoo profile, preserves its core JavaScript/Wasm, manifests, provenance, SBOM, BUILDINFO and license notices, then overlays only the current reviewed distribution wrapper files:

- the package browser wrapper (`browser-*.js`);
- `wasm-zoo.mjs` Consumer API v1;
- generated bundler-aware `index.mjs`.

Historical GitHub Release assets are never rewritten. npm-only wrapper/package corrections use an independent npm distribution version while retaining the exact upstream version, Zoo builder version and immutable Release identity in package metadata.

### Ghostscript 1.x packaging

Ghostscript 1.0.0 needs the new launcher and Wasm together. The packager checks
the profile, upstream and builder versions, launcher capabilities and both
asset digests. The release-specific verifier checks the selected toolchain,
Ghostscript source digest, output devices and license inventory. The
published npm pin and Registry checksum stay in place
until the separate npm review is complete.

Run `bash builders/ghostscript/build.sh browser-full` followed by
`npm run npm:ghostscript:dev` to pack a private local build. See the
[integration tests](../builders/ghostscript/README.md#build-and-test) and
[migration guide](../packages/ghostscript/MIGRATION.md).

### QPDF wrapper preview

The 0.3.0 preview adds one-shot PDF operations to the bundler entry. Both entries expose the same methods on the runtime returned by `load()`. The adapter implements the methods using the existing CLI wrapper. The package generator uses `npm.runtime.operations` to export one-shot functions that release their runtime after each call.

The QPDF manifest uses `npm.nextVersion` for the wrapper update while `npm.version` and `npm.registryShasum` identify the published package. To pack a local preview from the verified, extracted `qpdf-v0.1.3` browser-full ZIP, run

```sh
node scripts/prepare-npm-package.mjs --slug qpdf --preview true --input npm-qpdf/input --output npm-qpdf/package
npm pack ./npm-qpdf/package --ignore-scripts
```

The QPDF canary runs the preview through Vite in three browsers and checks the TypeScript definitions and Next.js production builds in Chromium. Registry checks still use the published version. The existing npm follow-up preparation step accepts a reviewed `nextVersion` above every stable Registry version even when the binary tag is unchanged. Activation consumes that field in the packaging copy. Only publication reconciliation updates the public version and hash.

## QPDF Phase 4A: immutable Release npm canary (completed)

The QPDF canary downloads **all** assets from the reviewed `qpdf-v0.1.0` GitHub Release, verifies `SHA256SUMS.txt`, validates the extracted browser-full identity (QPDF 12.4.1, exact source commit, Zoo builder 0.1.0, Emscripten 6.0.8, provenance/SBOM and bundled QPDF/zlib/libjpeg notices), and only then generates the npm tarball.

The exact tarball is installed through `WASM_ZOO_NPM_PACKAGE_SPEC` into a clean Vite app and tested independently in Chromium, Firefox and WebKit. The operation performs structural check, linearization, AES-256 encryption, decryption and final PDF validation through the real upstream QPDF CLI. This canary workflow remains **read-only** and contains no Registry write.

## QPDF Phase 4B: published npm and 24-cell Registry lab

`@wasm-zoo/qpdf@0.1.0` was manually published from that exact reviewed Phase 4A tarball. The public npm Registry reports `dist.shasum` `83b2a89ec339d58ab0dcaf3c118385c3396955f1`, matching the reviewed artifact.

Package metadata now records `npm.status: published` plus that Registry SHA-1. Live Registry smoke verifies the SHA-1 before installation, then runs the real QPDF operation through Vite/Chromium. QPDF joins `publish-npm.yml` for future Trusted Publisher staged updates and joins the single-threaded Cross-browser Lab in Chromium, Firefox and WebKit, expanding the reviewed Registry-backed matrix from 21 to 24 cells. The initial local human publication does not claim npm Registry-generated build provenance; the package still preserves the immutable Release's independently verified provenance/SBOM files.

### QPDF npm 0.1.1 follow-up

`@wasm-zoo/qpdf@0.1.1` is published from immutable `qpdf-v0.1.1` / `qpdf-browser-full-12.4.2-zoo-0.1.1.zip`, exact upstream commit `4eba95899886e851cc41d76886483b347612f2a8`, and Zoo builder 0.1.1. Trusted Publisher staged publication completed with reviewed Registry `dist.shasum` `53714e9a98edca7fbe775b5028adde7719e86625`; the old 0.1.0 SHA-1 is not reused.

### libarchive npm 0.3.2 publication

`@wasm-zoo/libarchive@0.3.2` is **published** from `libarchive-v0.3.2` / `libarchive-browser-full-3.8.10-zoo-0.3.2.zip`, upstream libarchive 3.8.10, Zoo builder 0.3.2 and profile `browser-full`. The Release tag targets reviewed repository commit `f4d3a5a4c152915fee5a82ec26a025c8567282c2`; `npm.source.commit` records the actual upstream source commit `0c48412be2d94afe1859a807ea7896a18d8900bd`.

The owner completed Trusted Publisher staging and npm approval. Registry `latest` resolves to 0.3.2. The downloaded public tarball matches the successful Linux stage artifact byte-for-byte, with Registry SHA-1 `b8071be3b8d71b320004171a56498b67b49e3084` recorded in `npm.registryShasum`; the previous 0.3.1 hash is not reused. The earlier Windows local-pack hash differed only because four Wasm archive entries had different file permissions. The package Release remains unchanged and checksum-verified; GitHub does not currently enforce Release immutability.

## Published packages

libarchive 0.3.2 is published after owner-controlled Trusted Publisher staging and approval. Its Registry SHA-1 is `b8071be3b8d71b320004171a56498b67b49e3084`, verified against the successful stage artifact and the downloaded public tarball.

ImageMagick 0.4.6 is published after separate Trusted Publisher staging and maintainer 2FA approval. Registry SHA-1 `2a089ce9953871c243742099f51920c68782db1a` matches the reviewed tarball and is recorded in `npm.registryShasum`.

| npm package | npm version | upstream | Zoo builder | source Release | state |
| --- | ---: | ---: | ---: | --- | --- |
| `@wasm-zoo/jq` | `0.9.1` | jq 1.8.2 | `0.9.0` | `jq-v0.9.0` | published |
| `@wasm-zoo/libarchive` | `0.3.4` | libarchive 3.8.12 | `0.3.4` | `libarchive-v0.3.4` / `browser-full` | published |
| `@wasm-zoo/imagemagick` | `0.4.10` | ImageMagick 7.1.2-38 | `0.4.10` | `imagemagick-v0.4.10` / `browser-full` | published |
| `@wasm-zoo/ghostscript` | `1.0.0` | Ghostscript 10.08.1 | `1.0.0` | `ghostscript-v1.0.0` / `browser-full` | published |
| `@wasm-zoo/libvips` | `0.5.4` | libvips 8.19.0 | `0.5.4` | `libvips-v0.5.4` / `browser-core` | published |
| `@wasm-zoo/ffmpeg` | `0.2.9` | FFmpeg 9.1 | `0.2.9` | `ffmpeg-v0.2.9` / `browser-full` | published |
| `@wasm-zoo/qpdf` | `1.0.0` | QPDF 12.4.4 | `1.0.0` | `qpdf-v1.0.0` / `browser-full` | published |
| `@wasm-zoo/zstd` | `0.3.1` | Zstandard 1.6.0 | `0.3.1` | `zstd-v0.3.1` / `browser-full` | published |
| `@wasm-zoo/brotli` | `0.1.1` | Brotli 1.2.1 | `0.1.1` | `brotli-v0.1.1` / `browser-full` | published |

The original six packages completed their public Registry + Vite/Chromium gates; Zstandard is the seventh public distribution and QPDF is the eighth. Both manually bootstrapped packages bind live Registry tests to the exact SHA-1 of their reviewed three-browser tarballs. FFmpeg is intentionally pinned to the LGPL `browser-full` profile; the GPL/libx264 profile is not bundled into this package.

## Consumer usage

### jq

```bash
npm install @wasm-zoo/jq
```

```js
import { load } from "@wasm-zoo/jq";

const jq = await load();
try {
  const result = await jq.exec(["-M", "-c", ".", "/input.json"], {
    files: [{ name: "/input.json", data: new TextEncoder().encode('{"hello":"world"}') }]
  });
  console.log(result.stdout);
} finally {
  jq.dispose();
}
```

### libarchive

```bash
npm install @wasm-zoo/libarchive
```

```js
import { load } from "@wasm-zoo/libarchive";

const archive = await load({ tool: "bsdtar" });
try {
  const result = await archive.exec(["-xf", "/input.tar", "-C", "/out"], {
    files: [{ name: "/input.tar", data: tarBytes }],
    dirs: ["/out"],
    collectDirs: ["/out"]
  });
  console.log(result.files);
} finally {
  archive.dispose();
}
```

`libarchive` exposes the four published upstream CLI entry points through `load({ tool })`: `bsdtar`, `bsdcpio`, `bsdcat`, and `bsdunzip`.

### ImageMagick npm 0.4.6 follow-up (published)

`@wasm-zoo/imagemagick@0.4.6` was published from immutable `imagemagick-v0.4.6` / `imagemagick-browser-full-7.1.2-34-zoo-0.4.6.zip`, exact upstream commit `a0c4bf729a26a5c2feb28b0365b47a8db736078a`, and Zoo builder 0.4.6. Trusted Publisher staging and maintainer 2FA approval completed. The Registry SHA-1 `2a089ce9953871c243742099f51920c68782db1a` matches the reviewed tarball, and the downloaded Registry tarball also matches its SHA-512 integrity value. The npm profile remains `browser-full`; no upstream/toolchain/build pin or existing Release asset changes.

The public Registry identity is now recorded as `npm.registryShasum`. Require the published ImageMagick Registry/Vite smoke and all PR checks before human merge; do not stage or publish this version again. The earlier prepublication Registry deferral is not evidence for the published-version browser test.

### ImageMagick npm 0.4.5 follow-up (published)

`@wasm-zoo/imagemagick@0.4.5` was published from immutable `imagemagick-v0.4.5` / `imagemagick-browser-full-7.1.2-33-zoo-0.4.5.zip`, exact upstream commit `211e5b975a0019a88dcef5f84c1193f46738d815`, and Zoo builder 0.4.5. Trusted Publisher staged publication completed with maintainer 2FA approval. The reviewed tarball SHA-1 is `1a5433d9416441772d4ac6230466b90440111dfa` (recorded as `npm.registryShasum`); Registry-backed Vite/Chromium smoke and PR checks must pass before human merge. No upstream source pin, builder, package Release tag, or immutable Release asset changes in this PR.

### ImageMagick npm 0.4.4 follow-up

`@wasm-zoo/imagemagick@0.4.4` is published from immutable `imagemagick-v0.4.4` / `imagemagick-browser-full-7.1.2-32-zoo-0.4.4.zip`, exact upstream commit `ad98b244c995d2e3051757fa3b7855f45b550d24`, and Zoo builder 0.4.4. Trusted Publisher staged publication completed with reviewed Registry `dist.shasum` `a4dcbc9948eecf9e409d0e0c9fbd4a10463cd3e4`.

### ImageMagick

```bash
npm install @wasm-zoo/imagemagick
```

```js
import { load } from "@wasm-zoo/imagemagick";

const magick = await load();
try {
  const result = await magick.exec(["/input.png", "-resize", "640x640>", "/out/output.jpg"], {
    files: [{ name: "/input.png", data: inputBytes }],
    dirs: ["/out"],
    outputs: ["/out/output.jpg"]
  });
  console.log(result.files[0]);
} finally {
  magick.dispose();
}
```

The npm distribution keeps the reviewed browser-full PNG/JPEG-focused feature set and does not add delegates that are absent from the immutable ImageMagick Release.

### Ghostscript

```bash
npm install @wasm-zoo/ghostscript
```

```js
import { load } from "@wasm-zoo/ghostscript";

const gs = await load();
try {
  const result = await gs.exec([
    "-dSAFER", "-dBATCH", "-dNOPAUSE",
    "-sDEVICE=pdfwrite", "-sOutputFile=/out/output.pdf", "/input.ps"
  ], {
    files: [{ name: "/input.ps", data: postScriptBytes }],
    dirs: ["/out"],
    outputs: ["/out/output.pdf"]
  });
  console.log(result.files[0]);
} finally {
  gs.dispose();
}
```

Ghostscript's WebAssembly binary is AGPL-3.0-or-later. The npm package preserves `LICENSE-Ghostscript.txt` and the complete reviewed `THIRD-PARTY-LICENSES/` directory from the immutable Release; consumers should review those notices before redistribution.

### libvips npm 0.5.3 follow-up

`@wasm-zoo/libvips@0.5.3` is published from immutable `libvips-v0.5.3` / `libvips-browser-core-8.18.7-zoo-0.5.3.zip`, exact upstream commit `24ad4d042940e6bf99a68871ba886ca8847c9c82`, and Zoo builder 0.5.3. The npm profile remains `browser-core`; `browser-full` is not silently substituted into the Registry package. Trusted Publisher staged publication completed with reviewed Registry `dist.shasum` `f1561fbfae5c7b5d75aba19881bd2d5f4706111a`.

### libvips

```bash
npm install @wasm-zoo/libvips
```

```js
import { load } from "@wasm-zoo/libvips";

const runtime = await load();
try {
  const vips = runtime.api;
  const image = vips.Image.newFromBuffer(inputBytes);
  const resized = image.resize(0.5);
  const jpeg = resized.writeToBuffer(".jpg[Q=80]");
  resized.delete();
  image.delete();
  console.log(jpeg);
} finally {
  runtime.dispose();
}
```

The npm tarball bundles only the reviewed `browser-core` profile (JPEG/PNG/WebP). `load({ profile: "browser-full" })` is rejected by the npm entry rather than silently using browser-core assets under a browser-full label. libvips uses pthreads, so hosting must provide `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` (or equivalent cross-origin isolation) so `SharedArrayBuffer` is available.

### FFmpeg

```bash
npm install @wasm-zoo/ffmpeg
```

```js
import { load } from "@wasm-zoo/ffmpeg";

const ffmpeg = await load();
try {
  const result = await ffmpeg.exec([
    "-i", "/input.mp4",
    "-c", "copy",
    "/output.mp4"
  ], {
    files: [{ name: "/input.mp4", data: inputBytes }],
    outputs: ["/output.mp4"]
  });
  console.log(result.files[0]);
} finally {
  ffmpeg.dispose();
}
```

`@wasm-zoo/ffmpeg` intentionally bundles only the LGPL `browser-full` profile. The repository's `browser-full-gpl` / libx264 build remains a separate immutable Release profile and is not silently mixed into the npm tarball. `load({ profile: "browser-full-gpl" })` is rejected. FFmpeg uses pthreads and therefore requires cross-origin isolation / `SharedArrayBuffer`, just like libvips.

### QPDF

```bash
npm install @wasm-zoo/qpdf
```

```js
import { load } from "@wasm-zoo/qpdf";

const qpdf = await load();
try {
  const result = await qpdf.exec(["/input.pdf", "/output.pdf", "--linearize"], {
    files: [{ name: "/input.pdf", data: inputBytes }],
    outputs: ["/output.pdf"]
  });
  console.log(result.files[0].data);
} finally {
  qpdf.dispose();
}
```

The npm package contains the reviewed single-threaded `browser-full` upstream QPDF CLI. It requires no SharedArrayBuffer. Inputs/outputs are explicitly staged through MEMFS, and the live Registry fixture verifies check, linearize, AES-256 encryption, decryption and final structural validation.

### Brotli

```bash
npm install @wasm-zoo/brotli
```

```js
import { load } from "@wasm-zoo/brotli";

const brotli = await load();
try {
  const result = await brotli.exec(["-q", "11", "-o", "/output.br", "/input.bin"], {
    files: [{ name: "/input.bin", data: inputBytes }],
    outputs: ["/output.br"]
  });
  console.log(result.files[0].data);
} finally {
  brotli.dispose();
}
```

The npm distribution is the reviewed single-threaded upstream Brotli CLI in `browser-full`; it requires no SharedArrayBuffer or cross-origin isolation. The Registry identity is pinned to `6d66df90e8d472e5f2e24e1c1c1ec547ea6923a7`.

## Bundler asset handling

The npm entry uses static `new URL(..., import.meta.url)` expressions for every core JavaScript/Wasm pair so modern bundlers can emit hashed production assets.

- jq, ImageMagick, Ghostscript, libvips and FFmpeg each forward one emitted `coreJsUrl` / `wasmUrl` pair into Consumer API v1. libvips maps the emitted JavaScript asset to its native `jsUrl` loader option.
- libarchive exports a per-tool asset map and forwards it as `toolAssets`, allowing each CLI Worker to use the actual emitted `*-core.js` and `*-core.wasm` URL instead of assuming unhashed filenames.
- Ghostscript also exercises recursive immutable-Release directory copying so the complete `THIRD-PARTY-LICENSES/` tree is retained in the npm tarball.

This is the same class of issue caught by the initial jq Vite production smoke, so the multi-tool libarchive wrapper is designed to avoid repeating that failure mode.

For manual/self-hosted deployments, import `<package>/self-hosted` and use the normal Consumer API v1 `baseUrl` contract.

## Package validation

```text
npm run npm:check
```

The contract test synthesizes the immutable-Release input shape for every npm-enabled package, generates a real package, runs `npm pack`, installs the resulting `.tgz` into a clean temporary project, and verifies:

- package name/version and immutable Release identity;
- current reviewed wrapper overlay;
- Consumer API v1 entrypoints;
- statically referenced bundler assets;
- runtime/Wasm/metadata/license files under `node_modules`;
- publishing workflow safety guards.

## Live registry validation

The generic live smoke is:

```text
npm run npm:smoke -- --slug jq
npm run npm:smoke -- --slug libarchive
npm run npm:smoke -- --slug imagemagick
npm run npm:smoke -- --slug ghostscript
npm run npm:smoke -- --slug libvips
npm run npm:smoke -- --slug ffmpeg
npm run npm:smoke -- --slug zstd
npm run npm:smoke -- --slug qpdf
```

or the convenience scripts:

```text
npm run npm:smoke:jq
npm run npm:smoke:libarchive
npm run npm:smoke:imagemagick
npm run npm:smoke:ghostscript
npm run npm:smoke:libvips
npm run npm:smoke:ffmpeg
npm run npm:smoke:zstd
npm run npm:smoke:qpdf
```

`scripts/smoke-npm-package.mjs` installs the exact public npm distribution into a clean app, uses pinned Vite and Playwright versions, performs a production build, checks the emitted Wasm asset count, serves `dist/` with an in-process Node HTTP server, executes the package in Chromium, closes browser/server resources, and emits an explicit cleanup marker.

The jq fixture performs a real JSON transformation. The libarchive fixture creates a TAR in the browser, extracts it with `bsdtar`, and verifies the returned file bytes. The ImageMagick fixture creates a PPM image in the browser, resizes it with the real `magick` CLI, writes PNG, then validates its PNG signature and 2×2 IHDR dimensions. The Ghostscript fixture generates PostScript in-browser, converts it to PDF with the real `pdfwrite` device, and validates `%PDF-` / `%%EOF` framing. The libvips fixture runs under COOP/COEP, decodes a real PNG through `runtime.api`, resizes 2×2 to 1×1, then validates JPEG and WebP output signatures. The FFmpeg fixture runs under COOP/COEP, feeds raw signed 16-bit PCM into the real `ffmpeg` CLI, writes a WAV through `pcm_s16le`, and validates RIFF/WAVE framing. Zstandard compresses/decompresses a real `.zst` frame and rejects malformed input. QPDF performs structural check, linearization, AES-256 encryption, decryption and final structural validation. Zstandard and QPDF also verify their recorded Registry SHA-1 identities before live Registry installation.

`.github/workflows/npm-package-smoke.yml` is manually selectable across all eight published packages. The QPDF published-promotion PR is gated on the live Registry QPDF fixture; scheduled live-registry runs keep the stable published jq baseline, while any package can be selected manually for a package-specific Registry regression.

## Automated npm follow-up

After this automation is merged to main, a successful manually tagged package Release explicitly dispatches `npm-follow-up.yml` for that package. It does not rely on a `release.published` event, because Releases created using `GITHUB_TOKEN` do not start ordinary downstream event workflows.

1. The follow-up verifies the stable Release, its tag commit being an ancestor of reviewed main, tagged package metadata and exact source commit. It opens `automation/npm-prepare-<slug>-<npm-version>` with `npm.pending` containing the proposed version, profile, source Release/asset and repository Release commit.
2. Human review and merge starts a main-branch `workflow_dispatch` of the existing `publish-npm.yml` Trusted Publisher workflow. Current `npm.version`, `npm.source` and `npm.registryShasum` remain unchanged while publication is pending, so normal Registry-backed main tests still use the current public distribution.
3. Packaging verifies the selected ZIP against `SHA256SUMS.txt`, checks source/profile/build provenance and core JS/Wasm SHA-256, and overlays the reviewed main runtime. It packs **once**. Chromium, Firefox and WebKit independently exercise that exact tarball through the existing Vite real-operation fixture.
4. Only after all three pass, the stage job records SHA-1 and SHA-512 plus exact source identity on the preparation PR **before** calling `npm stage publish <tested-tarball>`. It uses the existing `publish-npm.yml` Trusted Publisher and no long-lived publish token. The default profile remains unchanged, including libvips `browser-core` and FFmpeg LGPL `browser-full`.
5. The maintainer approves the staged version in npm with 2FA.
6. The hourly follow-up checks pending exact versions. Only Registry 404 means “still waiting”; authentication, rate limits and other failures fail visibly. It downloads the public tarball, verifies Registry metadata and downloaded bytes against the recorded SHA-1/SHA-512, and opens `automation/npm-published-<slug>-<npm-version>` with the new current identity, Registry SHA-1, README/distribution rows and changelog/catalog.
7. Verify and the published-package Cross-browser Lab are explicitly dispatched on that PR, including for bot-created PRs. Human review/merge completes the repository record.

Preparation does not automatically merge anything, create package tags, recreate Release assets or approve npm publication. All nine upstream promotion configurations keep the public npm identity pinned until the separate npm follow-up succeeds. npm versions are independently incremented above the reviewed/public stable versions, rather than copied from the builder version. A second package release cannot overwrite an already pending publication.

### Recovery and retries

Existing preparation/record PRs are reused without overwriting human edits; closed PRs are not silently reopened. Stage jobs serialize per package/version. If that version is already public or an Actions-bot stage-attempt receipt exists, the stage is skipped. A receipt is written before the Registry write, so a timeout cannot cause an automatic duplicate. If staging failed after reservation, inspect the linked run and npm stage first; only remove that specific bot receipt after confirming no stage or public version exists, then retry the reviewed pending target. A rejected npm stage also requires this explicit recovery; it is not silently restaged.

A failed Release-to-follow-up dispatch can be retried after this change is present on main:

```bash
gh workflow run npm-follow-up.yml --ref main -f action=prepare -f slug=imagemagick -f tag=imagemagick-v0.4.7
```

The tag must match the current reviewed package Release. This command does not recreate a tag or Release. Historical Releases are not automatically staged just because the workflow is installed.

After npm approval, reconcile immediately instead of waiting for the hourly check:

```bash
gh workflow run npm-follow-up.yml --ref main -f action=reconcile
```

The manual `publish-npm.yml` modes remain available: `pack` validates/builds the tarball and runs the three browser tests without a Registry write; `stage` always selects a human-merged pending target on main and runs those gates before staging. To retry an approved preparation target, select `pending=true` on main:

```bash
gh workflow run publish-npm.yml --ref main -f slug=imagemagick -f mode=stage -f pending=true
```

The existing Trusted Publisher must permit staged publishing for `publish-npm.yml`; its workflow filename and npm 2FA approval requirement are preserved. GitHub Actions must be allowed to create PRs, as already required by upstream promotion automation.

## Rollout completion

The v0.13.0 npm rollout completed in this order:

1. jq — published;
2. libarchive — published;
3. ImageMagick — published;
4. Ghostscript — published;
5. libvips — published;
6. FFmpeg — published.

Cross-browser compatibility work follows in v0.14.0 now that all six packages have a stable npm install path.
