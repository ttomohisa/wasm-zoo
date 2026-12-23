# QPDF 1.0.0 browser comparison

On this Windows x64 machine, the [@neslinesli93/qpdf-wasm](https://github.com/neslinesli93/qpdf-wasm)
0.3.1 adapter had lower median latency on all seven workloads. For the 512-page merge
the median difference was 2.55 ms. The two packages run different QPDF versions and
use different isolation strategies. These measurements cover the complete calls below
and cannot attribute the difference to a single implementation choice.

## Latency in milliseconds

| Operation | Zoo median | Peer median | Zoo p95 | Peer p95 |
| --- | ---: | ---: | ---: | ---: |
| First page count, including startup | 47.90 | 37.60 | 79.00 | 45.20 |
| Page count | 1.55 | 0.80 | 2.70 | 1.10 |
| Structural check | 1.70 | 0.70 | 2.10 | 0.90 |
| Linearize | 1.80 | 0.90 | 2.40 | 1.20 |
| Merge two single-page PDFs | 1.80 | 0.90 | 2.30 | 1.00 |
| Merge two 256-page PDFs | 10.70 | 8.15 | 12.40 | 9.30 |
| Page count, 16 MiB Blob via WORKERFS | 5.40 | 4.40 | 8.10 | 7.80 |

The [raw samples](comparison-1.0.0.json) include Wasm SHA-256 digests, input sizes,
engine versions and unaggregated timings. Chromium 153.0.8010.12 ran headless on an
Intel Core i5-12450H. The controller used Node.js 24.15.0 and Playwright 1.63.0.

| Package | Embedded QPDF | Wasm bytes | Wasm gzip bytes |
| --- | --- | ---: | ---: |
| @wasm-zoo/qpdf 1.0.0 local candidate | 12.4.4 | 1,399,195 | 511,960 |
| @neslinesli93/qpdf-wasm 0.3.1 | 12.2.0 | 1,334,286 | 449,654 |

Both gzip sizes use Node's `gzipSync` at level 9. They exclude JavaScript and other
package data. The build's separate GNU gzip output may differ.

## What was measured

- The runner uses one local HTTP server. Startup measures the interval from the
  first import or worker creation through receipt of a verified first page count.
  It uses 10 fresh browser contexts per package in one Chromium process. The browser
  executable startup and PDF generation are outside the timer. These are local
  startup measurements, with no production network delay.
- For each warm case the runner performs five warmups and 40 measured calls per
  implementation. The order alternates. Times are measured inside the page with
  `performance.now()`. The median averages the two central values. The p95 uses
  nearest rank, which is the maximum for the ten startup samples.
- Both implementations use a dedicated worker, identical CLI arguments, copied
  input views, transfer lists and output reads. Zoo uses one loaded runtime and a
  fresh Wasm instance for each call. The [peer adapter](../tests/next/peer-worker.js)
  reuses a module instance and removes files or unmounts WORKERFS after each call.
  The adapter captures the console streams used by the published factory.
- Fixtures are deterministic blank pages with valid page trees and cross-reference
  tables. The single-page input is 346 bytes. Each 256-page document is 30,240 bytes.
  The 16 MiB input adds whitespace before the cross-reference table and adjusts its
  offset. It exercises seeking, without modeling image decoding or a full rewrite.
- CLI status must be zero. Both page-count cases verify the expected count.
  After each timed write, the runner checks the PDF header, runs `--check` and verifies
  the page count. Linearized outputs also require a linearization dictionary.
  Validation after writes is excluded from latency. The benchmark does not measure
  rendering, peak memory, or cross-device performance.

## Reproduce

Build the [local candidate](../README.md#local-100-build). Copy
[`builders/qpdf/tests/next`](../tests/next) to a temporary directory and run the
following there, substituting the absolute path to the tarball. The comparison
package is only installed in the disposable fixture.

```sh
npm install --no-save --ignore-scripts --no-audit --no-fund /path/to/wasm-zoo-qpdf-1.0.0.tgz @neslinesli93/qpdf-wasm@0.3.1
npx playwright install chromium
node compare.mjs comparison.json
```

The [runner](../tests/next/compare.mjs) writes the report only after every check
passes. A separate `benchmark.mjs` measures repeated page counts against a previous
Zoo package and uses a different sample count.
