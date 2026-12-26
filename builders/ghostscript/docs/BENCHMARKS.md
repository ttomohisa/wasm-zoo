# Ghostscript browser comparison

These measurements used the private 0.8.0 candidate for the 1.0 API.
The raw files retain the version actually tested. The commands below
run the same comparison with the current development package.

On a **118 MB local PDF**, the 0.8.0 build rendered the last page in
**139.70 ms** at the median. The next fastest package took 256.55 ms
(okathira). Counting the pages took 50.30 ms versus 63.40 ms for jspawn
using an existing mount. The comparison used the same 64-page file and
the same Ghostscript options in one Chromium environment on 26 December 2026.

In [additional tests](#last-page-latency-across-browser-engines), the same
0.8.0 build also rendered page 64 with the lowest median and p95 on Firefox
and WebKit. The full 16-workload suite below ran in Chromium.

- **File and Blob inputs.** The local build had the lowest median in all
  seven cases, in both measurement blocks. The lead over the best competing
  median ranged from 3.4% for a full 12-page rewrite to 45.5% for the last
  page of the local file. The inputs use synthetic images and text.
- **Byte arrays and startup.** The okathira adapter had the lowest median
  in the other nine cases, including first use. Zoo 0.8.0 improved on Zoo
  0.7.3 for all 15 warm medians. Its first PNG took 341.85 ms including
  startup, slightly longer than the previous 335.40 ms.
- **Slower calls.** Zoo 0.8.0 had the lowest p95 in four cases. The last
  page of the local file remained faster at p95 (248.70 vs 452.20 ms).
  For the 12-page rewrite, okathira had a slightly lower p95 (760.90 vs
  770.70 ms). Small differences can reverse between runs.

For a document picker, pass a browser File directly to `pageCount` and
`renderPage`. Calling `file.arrayBuffer()` first forces a full read. The
[Playground](../../../site/ghostscript-playground/) has **Count pages**
and **View last page** controls for PNG and JPEG. Its preview uses 150 dpi.
The measurements below use 144 dpi.

## Chromium latency in milliseconds

Each cell shows **median / p95**. Lower is faster. Bold identifies the
lowest median in a row. The Zoo columns are the local 0.8.0 build and the
published 0.7.3 build of `@wasm-zoo/ghostscript`. The peers are
`@okathira/ghostpdl-wasm@1.1.0` and `@jspawn/ghostscript-wasm@0.0.2`.
The mounted jspawn variant applies only to Blob and File inputs.

| Operation | Zoo 0.8.0 | Zoo 0.7.3 | okathira | jspawn, copy | jspawn, mounted |
| --- | ---: | ---: | ---: | ---: | ---: |
| First PNG, including startup | 341.85 / 733.40 | 335.40 / 1,125.10 | **291.90** / 489.60 | 328.70 / 540.60 | — |
| PNG, page 1 | 85.20 / 125.30 | 259.25 / 412.40 | **81.35** / 180.90 | 89.20 / 155.70 | — |
| JPEG, page 1 | 80.00 / 110.20 | 243.65 / 531.80 | **72.15** / 95.40 | 89.55 / 128.80 | — |
| Compress PDF, /ebook | 127.20 / 398.50 | 337.50 / 729.10 | **113.55** / 310.20 | 139.35 / 268.70 | — |
| Convert to grayscale | 384.55 / 629.50 | 631.20 / 957.30 | **355.80** / 565.00 | 391.45 / 695.70 | — |
| Rasterize PDF | 90.20 / 147.70 | 284.85 / 609.00 | **83.80** / 277.00 | 94.55 / 117.60 | — |
| 8-page PostScript → PDF | 84.00 / 189.30 | 248.50 / 447.10 | **72.40** / 135.40 | 82.70 / 151.10 | — |
| PDF → PostScript | 155.40 / 358.50 | 344.30 / 673.70 | **137.90** / 187.40 | 155.35 / 203.00 | — |
| Extract text | 86.75 / 126.50 | 229.45 / 403.40 | **73.75** / 130.00 | 93.25 / 192.30 | — |
| Padded Blob → PNG | **113.05** / 169.00 | 337.75 / 556.20 | 118.85 / 261.60 | 129.90 / 334.00 | 852.70 / 1,478.70 |
| Count pages, padded Blob | **51.40** / 118.30 | 216.95 / 438.30 | 68.20 / 109.20 | 80.65 / 132.50 | 62.50 / 126.80 |
| Count pages, 12-page PDF | **57.70** / 104.80 | 219.20 / 481.00 | 76.80 / 326.40 | 93.85 / 289.30 | 67.05 / 93.60 |
| Page 12 → PNG | **124.50** / 319.90 | 365.50 / 673.60 | 141.05 / 359.00 | 149.45 / 244.00 | 1,131.00 / 1,534.40 |
| Compress 12-page PDF, /ebook | **505.15** / 770.70 | 902.40 / 1,180.20 | 523.00 / 760.90 | 556.80 / 814.50 | 10,732.70 / 13,488.00 |
| Count pages, 64-page local File | **50.30** / 87.00 | 348.80 / 715.40 | 192.70 / 440.90 | 206.85 / 455.90 | 63.40 / 86.70 |
| Page 64 of a local File → PNG | **139.70** / 248.70 | 472.45 / 893.50 | 256.55 / 452.20 | 306.70 / 606.30 | 1,560.45 / 1,977.30 |

For the 64-page render, the individual block medians were 144.35 and
138.15 ms for Zoo 0.8.0, and 259.65 and 255.15 ms for okathira. For the
12-page rewrite, the corresponding pairs were 505.15 and 511.35 ms
versus 509.90 and 526.50 ms. The first example has a much larger margin.
The [samples](comparison-0.8.0.json) are in execution order for each
package and workload. The first 20 and last 20 warm observations form
the two blocks.

## Last-page latency across browser engines

We repeated the two 64-page File workloads in
[Firefox](file-firefox-0.8.0.json) and [WebKit](file-webkit-0.8.0.json).
The file, Wasm hashes, output byte lengths and trial counts matched the
Chromium run. These are Playwright browser engines on the same Linux
machine. Device performance and shipping Safari builds can differ.

The 0.8.0 median for rendering page 64 was **45.5% lower in Chromium,
60.1% lower in Firefox and 33.3% lower in WebKit** than the next fastest
package, okathira. It also had the lowest p95 in each engine for that
render. Each cell below shows median / p95 in milliseconds.

| Engine | Operation | Zoo 0.8.0 | Zoo 0.7.3 | okathira | jspawn, copy | jspawn, mounted |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Firefox 155.0 | Count pages | **61.50** / 95.00 | 464.50 / 920.00 | 290.50 / 767.00 | 302.00 / 862.00 | 62.00 / 85.00 |
| Firefox 155.0 | Last page → PNG | **145.00** / 342.00 | 593.50 / 1,030.00 | 363.00 / 822.00 | 404.00 / 932.00 | 478.00 / 971.00 |
| WebKit 26.6 | Count pages | **64.00** / 118.00 | 363.00 / 765.00 | 201.50 / 372.00 | 212.00 / 524.00 | 80.00 / 108.00 |
| WebKit 26.6 | Last page → PNG | **180.00** / 472.00 | 532.50 / 859.00 | 270.00 / 587.00 | 280.50 / 707.00 | 2,952.50 / 4,563.00 |

Counting pages was closer. The mounted jspawn adapter had a lower p95
than 0.8.0 on all three engines. In Firefox the difference between their
medians was half a millisecond and the order changed between blocks.
Treat the two Firefox page-count results as a tie in practice.

## Browser assets

The local build cuts the uncompressed Wasm size by 9.2% relative to 0.7.3.
The gzip reduction is 5.3%. Compared with okathira the difference in total
compressed browser assets is only about 30 kB. Network caches and delivery
settings may matter more than that difference.

| Package | Ghostscript | Wasm bytes | Wasm gzip | Wasm + JS gzip | Initial memory (MiB) |
| --- | --- | ---: | ---: | ---: | ---: |
| @wasm-zoo/ghostscript 0.8.0 (local) | 10.08.1 | 15,355,512 | 11,057,679 | 11,088,344 | 20 |
| @wasm-zoo/ghostscript 0.7.3 | 10.08.1 | 16,908,857 | 11,673,675 | 11,698,085 | 128 |
| @okathira/ghostpdl-wasm 1.1.0 | 10.06.0 | 15,533,045 | 11,103,918 | 11,118,128 | 29.4375 |
| @jspawn/ghostscript-wasm 0.0.2 | 9.56.0 | 16,177,271 | 11,226,219 | 11,256,890 | 64 |

Wasm + JS sums the individually compressed browser files. Zoo includes its
entry, ESM adapter, worker bridge and Emscripten launcher. Both peers include
their factory script. The test adapter, application code and npm metadata
are excluded. All gzip sizes in this table use Node's `gzipSync` at level 9.
The build also emits a separate 11,033,684-byte `gs-core.wasm.gz` using GNU
gzip with `-9 -n`.

Initial memory is the minimum declared in each Wasm memory section in
64 KiB pages. It does not measure peak usage. The Zoo builds use the same
Ghostscript 10.08.1 source. Builder 0.8.0 uses size optimization with LTO
and additional optimization for selected interpreter and image functions.
It retains bundled fonts, CMaps and ICC profiles. The single-threaded build
omits Tesseract OCR. `txtwrite` extracts an existing text layer. See the
[migration guide](../../../packages/ghostscript/MIGRATION.md) for the change.

## Reading one page of a large file

A [separate experiment](../tests/next/input-reads.mjs) used the 0.8.0 typed
API on a local **117,997,174-byte PDF**. The document has 64 pages with
distinct RGB images and text. It has no added padding. A file picker supplies
the on-disk file to the browser. Both operations ran with forced MEMFS and
then in the automatic mode, which selected WORKERFS.

| Operation | MEMFS bytes | Auto bytes | Auto worker reads |
| --- | ---: | ---: | ---: |
| `pageCount(file)` | 117,998,202 | 23,452 | 4 |
| `renderPage(file, { page: 64, dpi: 144 })` | 117,998,202 | 2,392,164 | 73 |

Chromium 153.0.8010.12, Firefox 155.0 and WebKit 26.6 reported the same counts.
Both modes returned 64 pages and identical SHA-256 hashes for the 480 × 320
PNG in all three browsers. See the [per-browser measurements](input-reads-0.8.0.json).

The test counts input bytes requested via `Blob.arrayBuffer()` and returned by
`FileReaderSync.readAsArrayBuffer()`. Each total includes the helper's 1,028-byte
header check on the main thread. The worker read count excludes that check.
The test also serves the Wasm with a generic MIME type and verifies a single
download. These are JavaScript-visible reads. OS caching, physical disk I/O,
memory usage and rendering speed require separate measurements. A full rewrite
may need every page.

The test also inspects the exported WebAssembly memory of each new instance.
In both input modes, the linear memory started at 20 MiB. Its length at
completion was 20 MiB for counting and 28.81 MiB for rendering. This excludes JS
buffers, browser caches and other process memory. MEMFS and WORKERFS can
have the same linear memory length despite different amounts of file data
read into JavaScript.

## Compression output

A separate [rendering check](../tests/next/rewrites.mjs) runs `/ebook` once
per package and input. Poppler 26.05.0 renders both the input and every
output at 144 dpi. Each cell gives **PDF bytes / mean absolute error**.
The error is the average absolute difference across all 8-bit RGB channels
and all pages relative to the input render. Lower is closer on this metric.

| Input | Zoo 0.8.0 | Zoo 0.7.3 | okathira | jspawn |
| --- | ---: | ---: | ---: | ---: |
| 1 page | 5,325 / 1.219 | 5,339 / 1.219 | 5,335 / 1.219 | 6,456 / 1.522 |
| 12 pages | 39,387 / 1.241 | 39,403 / 1.241 | 39,398 / 1.241 | 43,020 / 1.673 |

Zoo 0.8.0, Zoo 0.7.3 and okathira produced identical RGB byte sequences on
these two fixtures. All four packages retained the expected text on each
page, verified independently with `pdftotext` after normalizing whitespace.
The [output measurements](rewrites-0.8.0.json) include hashes of the raw RGB
data. The small size differences between the newer builds can reflect metadata.
The uncompressed source patterns compress unusually well. Neither file is
representative of an already optimized photo scan, and a pixel average alone
cannot establish visual quality.

## How to read the comparison

The table reports wall time in milliseconds for each complete `exec` call.
The four packages use identical Ghostscript flags and receive the same input
data. Times include worker communication, input handling, interpreter setup,
execution and receipt of output bytes. The first PNG also includes module
loading, Wasm compilation and worker creation. The server streams uncompressed
assets from memory over loopback. Real network and application startup costs
will vary.

- The [runner](../tests/next/compare.mjs) uses headless Chromium 153.0.8010.12
  via Playwright 1.63.0 and Node.js 24.22.3 on Linux x64. The machine reported
  an AMD EPYC 9V74 with a container limit of four CPUs and 16 GiB of memory.
  All runs share one browser process. Each startup uses a fresh browser context
  and a prepared input. Compilation caches at the process or OS level may persist.
- Each package has 12 startup samples. Every warm case has two blocks in fresh
  contexts. Per block the runner discards five warmups and measures 20 calls
  in a rotating, balanced order. This gives 40 observations per package and
  workload. The median averages the two middle observations. The p95 uses
  nearest rank, which is the maximum for startup. All 2,728 retained timings
  are in the [raw report](comparison-0.8.0.json).
- The candidate retains compiled code and a worker, giving each job fresh
  Wasm memory, Ghostscript state and files. Zoo 0.7.3 creates a worker per job.
  The [peer adapter](../tests/next/peer-worker.js) keeps a live Emscripten
  instance per block and unlinks inputs and outputs between calls. It copies
  byte views, uses transfer lists and reads Blobs and Files in the worker. The
  candidate uses WORKERFS for page selection and counting on the two Blobs
  and the local File.
  Its automatic policy uses MEMFS for the 22 MB whole-document rewrite.
  The timings include the integration code and several upstream versions.
  Differences cannot be attributed to compiler flags or worker reuse alone.
- The jspawn package exposes WORKERFS as well as MEMFS. A fifth adapter
  (`jspawnMounted`) measures it on each of the seven Blob and File tasks. This
  version exposes `FS.mount` but lacks a public `FS.unmount`. The adapter
  keeps the same immutable input mounted across the block, including
  warmup, and the worker closes at the end. This gives jspawn the benefit
  of an already-mounted input. Zoo mounts and releases each job separately.
  The other jspawn column uses a fresh byte copy per call.
- A preliminary run using a single long sequence of different devices lost a
  Chromium page while running the okathira adapter. The cause was undetermined.
  The reported comparison starts each device in its own context for **all**
  packages. As a separate reliability check, the candidate also completed
  45 PNG, 45 JPEG and 45 text jobs in sequence on the same worker.
- The comparison tests CLI calls through the installed packages. The checks
  for the named helpers, input validation, cancellation and recovery run
  separately. These timings do not establish performance on other devices,
  peak memory, output fidelity across arbitrary documents or npm adoption.

## Documents and output checks

[Fixture code](../tests/next/fixtures.mjs) generates all five inputs locally.
The 1,844,013-byte PDF has a 960 × 640 uncompressed synthetic RGB image and
selectable Helvetica text on a 240 × 160 point page. The 18,621,230-byte Blob
contains the same pixels with 16 MiB of whitespace before the cross-reference
table and an adjusted offset. It exercises seeking and input copies. A document
with 16 MiB of additional image data would have a different decoding cost.
The unpadded 22,124,672-byte PDF contains twelve distinct
960 × 640 RGB images with numbered text layers, one image per page. It tests
counting, seeking to the last page and reading the entire document to rewrite
it. The 117,997,174-byte PDF follows the same pattern over 64 pages. The
runner writes it to a temporary file and selects it through a file input
before timing. Browser or OS caches may hold its contents across repetitions.
The 1,445-byte PostScript document has eight pages of increasing width.

The timer stops on receipt of the result. Every measured call and warmup must
then pass the following checks before the runner continues.

- The CLI exits successfully. Page counts return one, twelve or 64 pages.
- PNG and JPEG decode at 480 × 320 with the expected center color range.
  Both use 144 dpi and four-bit graphics and text antialiasing. JPEG uses
  quality 85. The last-page tests check the center red channel for page 12
  or 64, respectively.
- PDF output passes `check` and the expected page count in
  `@wasm-zoo/qpdf@1.0.0`. The `/ebook` rewrite must shrink both RGB fixtures.
  PDF rasterization uses `pdfimage24` at 144 dpi. Separate integration tests
  check grayscale channels, removal of the text layer and the PS round trip.
- PostScript starts with `%!PS-Adobe`. Extracted text contains `Zoo scan`.

## Reproduce

Build from the repository root using the [builder prerequisites](../README.md#build-and-test).
Only the disposable fixture needs the peer packages.

```bash
bash builders/ghostscript/build.sh browser-full
npm run npm:ghostscript:dev
source builders/ghostscript/versions.env
tarball="$PWD/artifacts/ghostscript/wasm-zoo-ghostscript-$BUILDER_VERSION.tgz"
site="$PWD/site"
fixture=$(mktemp -d)
cp -R builders/ghostscript/tests/next/. "$fixture/"
cd "$fixture"
npm install --ignore-scripts --no-save --no-audit --no-fund "$tarball" \
  gs-baseline@npm:@wasm-zoo/ghostscript@0.7.3 \
  @okathira/ghostpdl-wasm@1.1.0 @jspawn/ghostscript-wasm@0.0.2
npx playwright install chromium
node compare.mjs "comparison-$BUILDER_VERSION.json"
node compare.mjs --stress
node input-reads.mjs chromium
node compare.mjs --proofs > "rewrites-$BUILDER_VERSION.json"
node playground.mjs "$site" chromium
```

The optional `--proofs` check requires `pdftoppm` and `pdftotext` from
Poppler on the system path. Its output sizes can vary slightly with PDF
metadata. The latency runner does not invoke Poppler.

To repeat the file-read test in other engines, install Firefox and WebKit with
Playwright and pass `firefox` or `webkit` to `input-reads.mjs`.

Use `node compare.mjs --quick` for a short functional check. It writes
`quick.json` with a smaller sample count. Use the full command for a new
comparison. No peer files are included in the distributed Zoo package.

The additional runs use `node compare.mjs --local-file firefox` and
`node compare.mjs --local-file webkit` in the same fixture after
`npx playwright install firefox webkit`. A preliminary context verifies
each version and first PNG. Only page count and page 64 are timed for
these reports. The same two blocks and 40 observations apply. These 800
additional calls are separate from the 2,728 Chromium measurements.
The commands write `file-firefox.json` and `file-webkit.json`.
Append `--quick` for a shorter functional check.
