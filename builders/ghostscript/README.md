# Ghostscript builder

Build the upstream `gs` command-line interpreter for browsers and Node.js. The
reviewed Ghostscript source archive, SHA-256, corresponding source commit and
Emscripten toolchain are pinned in [versions.env](versions.env).

For usage see the [package guide](../../packages/ghostscript/README.npm.md),
[migration guide](../../packages/ghostscript/MIGRATION.md) and
[measured browser comparison](docs/BENCHMARKS.md).

## Profile

`browser-full` includes PDF and PostScript interpretation, the BMP, JPEG, PNG,
PS and TIFF output groups, bundled fonts, CMaps and ICC profiles. It runs on a
single thread inside a worker. See [architecture](docs/ARCHITECTURE.md) for
isolation, memory limits and the two input modes.

GhostPCL, GhostXPS, desktop print and display integrations and Tesseract OCR are
outside this profile. The `txtwrite` device reads an existing text layer.
An image-only page needs a separate OCR engine.

## Build and test

From the repository root, use Docker with Buildx, Node.js 22+ and Chromium.
Set `GHOSTSCRIPT_WASM_BROWSER` to the Chrome or Edge executable if automatic
detection fails. The Windows entry point is `build-ghostscript.bat browser-full`.

```sh
node builders/ghostscript/scripts/check-repository.mjs
node --test builders/ghostscript/tests/operations.test.mjs
bash builders/ghostscript/build.sh browser-full
npm run npm:ghostscript:dev
```

The Docker build fetches the official release archive and verifies its digest
before extraction. To use the archive from a corresponding-source bundle,
copy `ghostscript-<version>.tar.xz` to `builders/ghostscript/docker/` first.
Both paths enforce the same digest and version checks.

The browser test covers the reported upstream version, PDF rendering, PostScript
conversion, page order, extraction, large file mounting, mixed inputs, CLI errors
and recovery. It checks the size of both the raw and gzip-compressed Wasm.
The development command creates a private tarball in `artifacts/ghostscript/`.
Use the local tarball for testing before the npm release.

```bash
source builders/ghostscript/versions.env
tarball="$PWD/artifacts/ghostscript/wasm-zoo-ghostscript-$BUILDER_VERSION.tgz"
test -s "$tarball"
for browser in chromium firefox webkit; do
  WASM_ZOO_NPM_PACKAGE_SPEC="$tarball" npm run npm:smoke:ghostscript -- --development true --browser "$browser"
done

site="$PWD/site"
fixture=$(mktemp -d)
cp -R builders/ghostscript/tests/next/. "$fixture/"
(
  cd "$fixture"
  npm install --ignore-scripts --no-save --no-audit --no-fund "$tarball"
  npx playwright install chromium
  npm test
  node playground.mjs "$site" chromium
  node input-reads.mjs chromium --large
)
```

The fixture exercises the packed API, independent qpdf output checks, TypeScript
in bundler and NodeNext modes, Next.js static prerendering and real browser
rendering after both Turbopack and Webpack production builds. The Playground
test checks the sample, downloads, dedicated module workers, mobile layout,
cancellation and reload. It also accepts `firefox` and `webkit` when installed.
Use Node.js 22+ for the development tools. The runtime supports Node.js 20+.

The release checks exercise the declared API under browser and Node.js
export conditions. The strict type suite compiles consumers with isolated
browser, Web Worker and Node.js libraries on TypeScript 5.7, 5.9, 6.0 and 7.1.
The `--large` option adds a 600 MiB stream page count, a 128 MiB stream
rewrite, and a 74-page image PDF with over 128 MiB of real input and output.
QPDF checks both rewrites. Text extraction checks the 74 page labels in order.
The browser tests generate these documents locally.

## Japanese PostScript

The [Japanese example](tests/next/japanese.mjs) maps an unavailable
`Ryumin-Light` font to the bundled Droid Sans Fallback for one command.
It passes a trusted `cidfmap` in the virtual filesystem and uses
`UniJIS-UTF16-H` for the UTF-16BE text. The test checks both the extracted
string and the rendered strokes of 日. A correct string alone can hide a
wrong glyph mapping. Embed the original licensed font when exact typography
matters. Other writing systems may need different mappings.

## Source and licensing

The compiled program is AGPL-3.0-or-later. Commercial licensing is available
separately from Artifex. Review the licensing requirements before distribution
or network deployment. The Zoo wrapper is MIT licensed.

```sh
bash builders/ghostscript/scripts/prepare-release.sh
(cd builders/ghostscript/release && sha256sum -c SHA256SUMS.txt)
```

This prepares local artifacts only. The package-specific
`scripts/verify-npm-ghostscript-release.mjs` checks source and toolchain pins,
runtime features and the license inventory before creating the archives. The
npm staging workflow repeats the checks on the extracted release using the
tagged `versions.env`. The binary archive includes the Ghostscript
license, bundled third-party notices, build manifest, provenance, SBOM and
browser entry points. `THIRD-PARTY-LICENSES/INDEX.txt` lists source notices,
including the FreeType terms, the JPEG README and the Droid font notice.
`Resource_CMap-NOTICES.txt` groups the embedded Adobe CMap notices by source
file. This inventory covers the upstream source archive, including components
disabled in this build. See `features.json` for available devices and features.

The source archive includes the exact official source, build and packaging
scripts, runtime, profile, package tests and rebuild instructions.
