# Changelog

## Unreleased

- record @wasm-zoo/imagemagick@0.4.11 publication from imagemagick-v0.4.11; verified Registry SHA-1 `8bf32d55ebdc5a56970f017ff7440483e858187f` against the staged tarball;

- promote ImageMagick 7.1.2-39 to builder 0.4.11 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `78c281cbc555634425fc09879061b6529f5201c7`;

- record @wasm-zoo/ghostscript@1.0.0 publication from ghostscript-v1.0.0; verified Registry SHA-1 `ac054c02e376a053c45b24c23c269518829f29b9` against the staged tarball;

- Prepare Ghostscript builder 1.0.0 with nine typed PDF and PostScript operations, Node.js workers, on-demand browser file reads, cancellation and structured errors. Add a [migration guide](packages/ghostscript/MIGRATION.md), [browser measurements](builders/ghostscript/docs/BENCHMARKS.md) and an interactive sample. The single-threaded profile omits Tesseract OCR. The published npm pin stays unchanged.

- record @wasm-zoo/libarchive@0.3.4 publication from libarchive-v0.3.4; verified Registry SHA-1 `e5c5a26c9b37bdf0f0c6fde6676a92f9ccf05dd9` against the staged tarball;

- promote libarchive 3.8.12 to builder 0.3.4 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `68acf70c1fb6e490e45bbd0c29590945c29a069d`;

- record @wasm-zoo/qpdf@1.0.0 publication from qpdf-v1.0.0; verified Registry SHA-1 `3f46de46070004eca2200688f117455200665ce5` against the staged tarball;

- Release QPDF builder 1.0.0 with read-only WORKERFS inputs, reusable workers, Node.js support, typed errors and a [migration guide](packages/qpdf/MIGRATION.md). See the [browser comparison](builders/qpdf/docs/BENCHMARKS.md) for measured performance.

- record @wasm-zoo/qpdf@0.3.0 publication from qpdf-v0.1.3; verified Registry SHA-1 `f4ce1baec53670e011c39b20f65c7c3e77174375` against the staged tarball;

- Prepare `@wasm-zoo/qpdf@0.3.0` with typed functions for merging, splitting, extracting, repairing, encrypting, decrypting, linearizing, counting pages and checking PDFs. The same operations are available on the loaded runtime.

- record @wasm-zoo/qpdf@0.2.0 publication from qpdf-v0.1.3; verified Registry SHA-1 `02f9b999612f93db0358d0a714f263514963009a` against the staged tarball;

- Prepare `@wasm-zoo/qpdf@0.2.0` with TypeScript declarations, Next.js support and a new npm guide. QPDF exit code 3 now resolves with output files and diagnostics. Other nonzero statuses reject with the CLI result attached to the error.

- record @wasm-zoo/qpdf@0.1.3 publication from qpdf-v0.1.3; verified Registry SHA-1 `1556f9481ea8f9d954d66b459aa0d62d5eac8121` against the staged tarball;

- promote QPDF 12.4.4 to builder 0.1.3 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `007cd91a12f33407b403da68f8610afaf9eefca5`;

- record @wasm-zoo/imagemagick@0.4.10 publication from imagemagick-v0.4.10; verified Registry SHA-1 `d66fc81edc08ee92f164ca2d14de775a8ad35087` against the staged tarball;

- promote ImageMagick 7.1.2-38 to builder 0.4.10 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `66f4398441a0cdc08324962a98b0c472f7df0cee`;

- record @wasm-zoo/ghostscript@0.7.3 publication from ghostscript-v0.7.3; verified Registry SHA-1 `49bce50f300f91e2e8e6e9f63e5db8f091033f12` against the staged tarball;

- promote Ghostscript 10.08.1 to builder 0.7.3 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `d473babc54891f4048a063c4d5a5893fb61d9562`;

- record @wasm-zoo/libvips@0.5.4 publication from libvips-v0.5.4; verified Registry SHA-1 `fb9cfdaaf29c4ebe43588060d46bd06dc2e34bb8` against the staged tarball;

- promote libvips 8.19.0 to builder 0.5.4 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `137905684a6826c2a52430a5e513f87f52c524a6`;

- record @wasm-zoo/qpdf@0.1.2 publication from qpdf-v0.1.2; verified Registry SHA-1 `1c63ab2ef2566c54e993065b3e8c343f5028215b` against the staged tarball;
- record @wasm-zoo/zstd@0.3.1 publication from zstd-v0.3.1; verified Registry SHA-1 `bc45e6db9961941b9c34a93d731b644fa1ba9f00` against the staged tarball;
- record @wasm-zoo/imagemagick@0.4.9 publication from imagemagick-v0.4.9; verified Registry SHA-1 `2e5cbfae841dfaed743313e67e7178c39e0b4da4` against the staged tarball;

- promote QPDF 12.4.3 to builder 0.1.2 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `ef1d5e746fff340928cbc8ee4dffe82074abbbc7`;
- promote ImageMagick 7.1.2-37 to builder 0.4.9 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `7f2697b5372ddd9ee47a8ee9ddedfa996090b07f`;

- promote Zstandard 1.6.0 to builder 0.3.1 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `916e8e70b33317d469a41ee837e47317807815c8`;

- record @wasm-zoo/ffmpeg@0.2.9 publication from ffmpeg-v0.2.9; verified Registry SHA-1 `dd64027fab26c7652f142f6ab8a17edf5349b75b` against the staged tarball;

- promote FFmpeg 9.1 to builder 0.2.9 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `74e4393595cf2b5857f0da925c4e0dd74ea306e5`;

- record @wasm-zoo/imagemagick@0.4.8 publication from imagemagick-v0.4.8; verified Registry SHA-1 `b02543dd6b0b747c64a12bf6a8dbef98ba8d28bb` against the staged tarball;

- promote ImageMagick 7.1.2-36 to builder 0.4.8 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `dcec873ede2912a1b045a50fd54cd138ee5f3fa4`;

- record @wasm-zoo/imagemagick@0.4.7 publication from imagemagick-v0.4.7; verified Registry SHA-1 `ebb9f06b3e4a3a23cd145660feb305ca2a979fe9` against the staged tarball;

- record @wasm-zoo/libarchive@0.3.3 publication from libarchive-v0.3.3; verified Registry SHA-1 `9ca67a5f1af2cc5ee4936d2a17cfa66b1a861e5e` against the staged tarball;

- promote ImageMagick 7.1.2-35 to builder 0.4.7 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `5d1bcc55f2c83bc2ff802118b7369756610f3ad4`;

- promote libarchive 3.8.11 to builder 0.3.3 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `03036ffa409a2aa1c5bbad35be2202641a040fda`;

- record @wasm-zoo/brotli@0.1.1 publication from brotli-v0.1.1; verified Registry SHA-1 `6cc07aa0d5bf0feffd1a804df12106386d63ce61` against the staged tarball;

- promote Brotli 1.2.1 to builder 0.1.1 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `db24a98aed38a16de78cc05ca15cdd8dc2a0d92d`;

- automate Release-to-npm preparation PRs, reviewed-main three-browser tarball verification and Trusted Publisher staging, with human npm 2FA approval and automatic verified publication-record PRs; preserve current public npm identities while updates are pending;

- record the separately reviewed `@wasm-zoo/libarchive@0.3.2` npm publication from `libarchive-v0.3.2` / libarchive 3.8.10 / builder 0.3.2 after Trusted Publisher staging and maintainer approval, retaining `browser-full` and exact upstream commit `0c48412be2d94afe1859a807ea7896a18d8900bd` and binding the public tarball to reviewed Registry SHA-1 `b8071be3b8d71b320004171a56498b67b49e3084`;

- promote libarchive 3.8.10 to builder 0.3.2 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `0c48412be2d94afe1859a807ea7896a18d8900bd`;
- record the separately reviewed `@wasm-zoo/imagemagick@0.4.6` npm publication from immutable `imagemagick-v0.4.6` / ImageMagick 7.1.2-34 after Trusted Publisher staging and maintainer 2FA approval, retaining `browser-full` and exact upstream commit `a0c4bf729a26a5c2feb28b0365b47a8db736078a` and binding the public tarball to reviewed Registry SHA-1 `2a089ce9953871c243742099f51920c68782db1a`;

- promote ImageMagick 7.1.2-34 to builder 0.4.6 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `a0c4bf729a26a5c2feb28b0365b47a8db736078a`;

- publish the separately reviewed `@wasm-zoo/imagemagick@0.4.5` npm distribution from immutable `imagemagick-v0.4.5` / ImageMagick 7.1.2-33 through Trusted Publisher staging and maintainer 2FA approval, recording reviewed Registry `dist.shasum` `1a5433d9416441772d4ac6230466b90440111dfa` and requiring Registry-backed smoke before human merge;

- promote ImageMagick 7.1.2-33 to builder 0.4.5 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `211e5b975a0019a88dcef5f84c1193f46738d815`;

- batch the Registry-backed Cross-browser Lab by browser instead of by package/browser cell: install Chromium/Firefox/WebKit once each, execute all reviewed npm packages sequentially while continuing after individual failures, preserve all 27 per-cell JSON records and threaded capability evidence, and reduce a complete nine-package Lab from 29 runner jobs to 5 without weakening reviewed-main fail-closed publication rules;

- reduce GitHub Actions waste by impact-scoping the heavyweight Registry/browser/build workflows, keeping the full 27-cell Lab as reviewed-main evidence for project `VERSION` changes while skipping it for release-documentation/project-metadata-only pull requests, preventing generated catalog/status files from rebuilding Brotli/QPDF, avoiding duplicate Pages deployment before Lab completion, and cancelling stale heavy pull-request runs when a newer commit arrives;

## v0.19.0

- publish the separately reviewed `@wasm-zoo/brotli@0.1.0` npm distribution from immutable `brotli-v0.1.0/browser-full` after the exact canary tarball passed Vite Chromium/Firefox/WebKit quality-11 compress/integrity/decompress operations, recording Registry `dist.shasum` `6d66df90e8d472e5f2e24e1c1c1ec547ea6923a7` and expanding the manifest-derived Registry Lab from 24 to 27 operation cells; the initial local publish does not claim npm Registry-generated provenance, while the bundled reviewed CI provenance/SBOM remain intact;

- enable Brotli stable-release automatic candidates after the reviewed `brotli-v0.1.0` package release: resolve each Google Brotli Release tag to an exact commit, substitute version/ref/commit together, run the patch-zero upstream CLI Chromium round-trip gate, and allow success to create only a review-only promotion PR while merge/tag/Release/npm remain human-controlled;

- promote Brotli 1.2.0 from the patch-zero experimental feasibility gate to the ninth available package, adding a human-tag-triggered `brotli-v0.1.0` GitHub Release workflow, checksum-verified published-only Playground, local preview stager and Release Health pending state while keeping npm and automatic upstream candidates as separate reviews;

- add Google Brotli 1.2.0 as the ninth package feasibility builder, compiling the exact upstream CMake `brotli` executable target at commit `028fb5a23661f123017c060daa546b55cf4bde29` with zero Brotli source patches and gating it on a real Chromium quality-11 compression, integrity-test and byte-identical decompression round trip;

- repair upstream candidate/promotion Issue reporting by granting the candidate `report` job `issues: write` and escaping Markdown backticks inside unquoted shell heredocs, preventing `auto: command not found`, `Resource not accessible by integration`, and stripped workflow names in watcher comments; add static automation-contract guards for both failure modes;

- make the threaded Cross-browser aggregate consume the exact resolver-selected threaded matrix for each run, preventing prepublication npm PR deferrals from being misreported as missing libvips browser artifacts while keeping main/scheduled/manual runs complete and fail-closed;

- publish the separately reviewed `@wasm-zoo/libvips@0.5.3` npm distribution from immutable `libvips-v0.5.3` / libvips 8.18.7 through Trusted Publisher staged review, keeping the Registry package on `browser-core`, binding its source identity to builder 0.5.3 and exact upstream commit `24ad4d042940e6bf99a68871ba886ca8847c9c82`, and recording Registry `dist.shasum` `f1561fbfae5c7b5d75aba19881bd2d5f4706111a`;

- align the generic Registry/Vite smoke with npm-only pull-request staging: PR runs choose their deterministic baseline only from exact Registry-ready versions, while scheduled and manual Registry smokes keep the reviewed published-version requirement without prepublication deferral;

- publish the separately reviewed `@wasm-zoo/imagemagick@0.4.4` npm distribution from immutable `imagemagick-v0.4.4` / ImageMagick 7.1.2-32 through Trusted Publisher staged review, binding the source identity to builder 0.4.4 and exact commit `ad98b244c995d2e3051757fa3b7855f45b550d24` and recording Registry `dist.shasum` `a4dcbc9948eecf9e409d0e0c9fbd4a10463cd3e4`;

- make Cross-browser Lab pull-request matrices Registry-aware for separately reviewed npm-only updates: exact-version npm 404s are deferred until Trusted Publisher approval, while all other Registry failures remain fail-closed and main/scheduled/manual runs still require the complete reviewed package set;

- publish the separately reviewed `@wasm-zoo/qpdf@0.1.1` npm distribution from immutable `qpdf-v0.1.1` / QPDF 12.4.2 through Trusted Publisher staged review, binding builder 0.1.1 and exact commit `4eba95899886e851cc41d76886483b347612f2a8` and recording Registry `dist.shasum` `53714e9a98edca7fbe775b5028adde7719e86625`;

- promote libvips 8.18.7 to builder 0.5.3 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `24ad4d042940e6bf99a68871ba886ca8847c9c82`;

- unblock future libvips review-only promotions by validating the current immutable upstream/Emscripten/wasm-vips/compatibility commit pins structurally instead of requiring historical 8.18.6 constants, and keep the published libvips npm identity pinned to its prior immutable Release while the package Release advances; promotion rehearsal now covers the first-time npm source snapshot explicitly.

- promote ImageMagick 7.1.2-32 to builder 0.4.4 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `ad98b244c995d2e3051757fa3b7855f45b550d24` while keeping `@wasm-zoo/imagemagick@0.4.3` bound to the immutable `imagemagick-v0.4.3` source release until a separate npm-only review;
- snapshot the current immutable npm source identity when `keepNpmPinned` is enabled and opt ImageMagick promotions into that policy, so Registry-backed PR compatibility checks never target an unpublished future npm version;

- promote QPDF 12.4.2 to builder 0.1.1 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `4eba95899886e851cc41d76886483b347612f2a8`;

## v0.18.0

- derive published npm operational membership from package manifests through a shared resolver, including the Cross-browser Lab single/threaded matrices, public compatibility snapshot expectations and threaded aggregate reporting, so a newly published npm package no longer needs package-name enrollment edits in those paths;
- replace static npm workflow package choice lists with manifest-validated slug inputs and remove the QPDF rollout-specific pull-request smoke target in favor of a deterministic manifest-derived published baseline, while preserving package-specific real-operation fixtures and all reviewed release/npm publication boundaries;
- update onboarding and distribution contracts so `npm.status: published` automatically enrolls an available package in the three-browser evidence set after its explicit package-specific smoke fixture and reviewed Registry metadata are present;
- centralize automatic candidate registration, selected-job result routing and promotion repository-checker resolution around reviewed manifests/config while keeping package-specific candidate build jobs explicit, removing the eight-package workflow-dispatch choice list and duplicate result/checker case mappings without changing review-only promotion boundaries;
- generate a metadata-driven post-merge human handoff for automatic promotion PRs, embed the planned checklist in each review-only PR, and after a real promotion merge refresh idempotent PR/watcher-Issue comments with exact main-CI, package-tag, Release and conditional npm pack/stage commands while never executing merge/tag/Release/npm actions automatically;
- extend Release Health with live npm Registry alignment, recording reviewed version/source Release, Registry latest/version SHA-1 and update-pending state while treating QPDF/Zstandard `keepNpmPinned` drift as a visible separate-review warning rather than a broken package Release, and treating unreviewed source drift or recorded SHA mismatch as errors;
- complete eight-package local Playground parity by staging QPDF browser-full builds with reviewed version/commit/builder identity checks, and make `npm run check` fail when any available Playground package lacks a registered local stager;
- make the npm workflow contract line-ending agnostic so the manifest-driven slug check passes identically on Windows CRLF and Linux LF checkouts instead of reporting a false static-allowlist failure on PowerShell/Windows.

## v0.17.0

- publish `@wasm-zoo/qpdf@0.1.0` from the exact three-browser-verified immutable `qpdf-v0.1.0` Release-derived tarball; record Registry `dist.shasum: 83b2a89ec339d58ab0dcaf3c118385c3396955f1` as the reviewed publication identity and keep local-bootstrap provenance claims separate from the package's bundled Release provenance/SBOM;
- promote QPDF npm metadata from `canary` to `published`, add QPDF to the Trusted Publisher/staged update workflow and live Registry smoke, and expand the reviewed Cross-browser Compatibility Lab from 21 to 24 exact-version real-operation cells across eight public npm packages;

- add the prepublication `@wasm-zoo/qpdf@0.1.0` npm canary derived from immutable `qpdf-v0.1.0`, checksum-verify the complete GitHub Release, preserve QPDF/zlib/libjpeg notices, and gate the exact packed tarball with real QPDF check/linearize/AES-256 encrypt/decrypt operations in Chromium, Firefox and WebKit without any Registry write;
- keep QPDF npm identity independently pinned across future automatic package promotions; the completed human first publication is now bound to the reviewed Registry SHA-1, while future npm updates remain a separate review from package promotion.

- enable QPDF stable-release automation using the official `qpdf-<version>.tar.gz` GitHub Release asset, published SHA-256 digest and exact `v<version>` source commit, with the real browser-full PDF smoke as the candidate gate and a review-only promotion PR after success;
- add QPDF to the shared synthetic promotion rehearsal while keeping Emscripten 6.0.8, zlib 1.3.2 and libjpeg 9f independently reviewed/fixed, and preserve human-only merge, package tag, GitHub Release and npm publication boundaries.

- rehearse the complete QPDF release handoff in pull-request CI, including exact zlib/libjpeg corresponding source plus immutable Emscripten port recipe/header snapshots, without publishing or creating tags;
- treat a reviewed package whose human release tag has not been created yet as `pending` in Release Health rather than as a broken release.

- promote QPDF 12.4.1 from the experimental onboarding canary to an available reviewed package surface with a human-tag-triggered `qpdf-v0.1.0` GitHub Release workflow, corresponding source/provenance/SBOM/checksums and a published-only Playground;
- pin and verify the exact zlib 1.3.2 and libjpeg 9f source inputs selected by Emscripten 6.0.8, carry their distribution notices into the QPDF binary release, and checksum-verify the full published release before Pages stages QPDF assets.

- add QPDF 12.4.1 as the first `experimental` Package Onboarding canary, pinned to the official release archive SHA-256, signed-tag commit and Emscripten 6.0.8 toolchain without patching upstream QPDF;
- build the original qpdf CLI with native QPDF crypto, Emscripten zlib/libjpeg ports and wasm-native exceptions, gated by a real Chromium one-page-PDF/check/linearize/AES-256 encrypt-decrypt smoke test while keeping Release, Playground, npm and automatic promotion disabled.

- add a manifest-driven Package Onboarding Contract that validates staged planned/experimental/available package surfaces, executes every active builder repository checker, and fails when build/release/Playground/automatic-candidate wiring is incomplete;
- remove the hard-coded seven-builder validation list from Verify catalog so future package builders are discovered through the onboarding contract, while retaining package-specific source/toolchain checks in each builder.

## v0.16.1

- remove the libvips adapter gate by resolving the wasm-vips recipe, Emscripten source and both compatibility branch heads to immutable commits before any two-profile candidate build; if the adapter has not caught up, the watcher fails closed and retries later without creating a promotion PR;
- require both libvips browser profiles to build and pass browser smoke tests before review-only promotion preparation, while keeping merge, package/project tags, GitHub Releases and npm publication human-controlled.

## v0.16.0

- expose the reviewed upstream automation contract on Pages from package-manifest data, including candidate modes/profiles, review-only promotion paths and shared rehearsal coverage while showing libvips as adapter-gated rather than automatic;
- add a shared offline synthetic promotion rehearsal for every `candidateMode: auto` package, validating next-version pin/release/npm behavior in isolated worktrees while explicitly keeping libvips adapter-gated;
- enable Zstandard stable-release automation with exact-tag/commit candidates for both browser profiles, mandatory browser-full bidirectional native-zstd interoperability, and review-only promotion PRs while keeping merge/tag/release/npm publication human-controlled;
- keep the already-published Zstandard npm source identity separately pinned so future package promotions cannot silently rewrite or republish `@wasm-zoo/zstd`;
- normalize the libarchive builder README line breaks so future automated version substitutions do not create trailing-whitespace diffs under `git diff --check`.

## v0.15.0

- add Zstandard 1.5.7 as the seventh officially available Zoo package, retaining the exact reviewed official source and Emscripten pins, distinct bounded `browser-core` library and original upstream CLI `browser-full` profile;
- publish the manually reviewed `zstd-v0.3.0` immutable GitHub Release after two-profile Chromium, native bidirectional interoperability and corresponding-source checks; include checksum-covered ZIPs, source bundle, in-toto/SLSA provenance and CycloneDX SBOM, and deploy the released dual-profile Playground;
- initially distribute `@wasm-zoo/zstd@0.3.0` through a human-approved npm publish from the exact Phase 4A three-browser-verified tarball (`dist.shasum: 29add1aaf6ab0c3e9a3d538166a51a3f70cefa99`), bundling only the original `browser-full` CLI and retaining the separately downloadable `browser-core` library;
- add a Registry-backed Vite/Chromium promotion gate and expand the production Vite/Playwright compatibility lab from 18 to 21 exact-version real-operation cells across all seven npm packages in Chromium, Firefox and WebKit;
- publish only a complete, fresh, successful reviewed-`main` 21-cell browser snapshot, never recycled PR-only or older results; the observed initial `main` run passed all 21 cells and the subsequent Pages deployment published the verified dashboard;
- preserve review-only candidate promotion, manual merge, project/package tags and Registry publication; Zstandard candidate automation remains disabled (`none`) and libvips remains adapter-gated;

## v0.14.0

- sync README/npm distribution version tables with current package metadata and add a permanent documentation contract so future upstream promotions cannot leave current release versions stale;
- fix Ghostscript promotion metadata so official source-archive descriptions follow the promoted upstream version and future automatic promotions cannot leave stale version text;
- promote FFmpeg 9.0.2 to builder 0.2.8 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `946fcce07b6dcd0331c8cc609192aeff5e1924f8`;
- promote Ghostscript 10.08.0 to builder 0.7.2 after the isolated upstream candidate build and browser smoke test passed, moving the reviewed source pin to exact commit `4d175558193ad50d6fbc329fe28dbb48af626126`;
- fix automatic promotion PR scheduling so a successful selected upstream candidate still reaches the review-only promotion job when the other package-specific candidate jobs are skipped;
- make Ghostscript upstream promotions automatic by resolving the official source Release asset, GitHub-published SHA-256 digest and matching GhostPDL source commit before candidate build, then carrying the same immutable pins into the review-only promotion PR;
- launch the observed cross-browser npm lab with real production-Vite package operations, measured threaded-runtime support policy and the publicly verifiable main-run-only compatibility dashboard for the original six npm distributions (18 package/browser cells);

## v0.13.0

- complete the six-package npm rollout with public Registry + package-specific Vite/Chromium smoke gates for jq, libarchive, ImageMagick, Ghostscript, libvips and FFmpeg;
- record `@wasm-zoo/ffmpeg@0.2.7` as `published` after its pthread/COOP-COEP raw-PCM → WAV live smoke passed;
- retire the temporary brand-new-package bootstrap/direct-publish path after all six package names were created, leaving `pack` plus Trusted Publisher OIDC / `npm stage publish` as the maintained publication workflow;
- finalize the project version as WASM Zoo v0.13.0 while keeping every package's upstream pin, Zoo builder version and immutable GitHub Release unchanged;
- add `@wasm-zoo/ffmpeg@0.2.7` as the sixth and final npm rollout canary, deriving the LGPL `browser-full` core/metadata/license payload from immutable `ffmpeg-v0.2.7` while keeping the GPL/libx264 `browser-full-gpl` profile outside the npm tarball;
- add a cross-origin-isolated Vite/Chromium FFmpeg npm smoke that feeds real signed 16-bit PCM through the upstream `ffmpeg` CLI, writes WAV with `pcm_s16le`, and validates RIFF/WAVE framing;
- record libvips as `published` after `@wasm-zoo/libvips@0.5.2` completed its Registry + Vite/Chromium pthread/library-API smoke;

- add `@wasm-zoo/libvips@0.5.2` as the fifth npm rollout canary, deriving the browser-core `vips.js` / `vips.wasm` library payload from immutable `libvips-v0.5.2` while preserving the reviewed LGPL/wasm-vips/third-party notices;
- add npm profile pinning so a one-profile tarball cannot be requested as a different Zoo profile, and map libvips bundler-emitted `vips.js` through Consumer API `coreJsUrl` to the native `jsUrl` loader option;
- make the generic Vite/Chromium npm smoke server cross-origin isolated with COOP/COEP/CORP and add a real libvips PNG decode → resize → JPEG/WebP library-API smoke;
- record Ghostscript as `published` after `@wasm-zoo/ghostscript@0.7.1` completed its Registry + Vite/Chromium smoke;
- add `@wasm-zoo/ghostscript@0.7.1` as the fourth npm rollout canary, deriving its core/metadata payload from immutable `ghostscript-v0.7.1` and preserving `LICENSE-Ghostscript.txt` plus the complete reviewed `THIRD-PARTY-LICENSES/` tree;
- make the Ghostscript browser wrapper honor bundler-emitted `gs-core.js` / `gs-core.wasm` URLs and add a real Vite/Chromium PostScript-to-PDF smoke that validates `%PDF-` / `%%EOF` framing;
- extend the generic npm package generator and tarball-install contract to copy reviewed Release directories recursively, rather than dropping nested license inventories;
- record ImageMagick as `published` after `@wasm-zoo/imagemagick@0.4.3` completed its Registry + Vite/Chromium smoke;
- add `@wasm-zoo/imagemagick@0.4.3` as the third npm rollout canary, deriving its binary/core/metadata payload from immutable `imagemagick-v0.4.3` while overlaying the reviewed browser/Consumer API/bundler wrappers;
- make the ImageMagick browser wrapper honor bundler-emitted `magick-core.js` / `magick-core.wasm` URLs and add a real Vite/Chromium resize-to-PNG smoke that validates the output signature and dimensions;
- promote jq, libarchive and ImageMagick npm metadata to `published` after their Registry + production-browser gates;
- generalize the npm distribution generator and contract checks from the jq-only canary into package metadata-driven infrastructure shared by multiple Zoo packages;
- add `@wasm-zoo/libarchive@0.3.1` as the second npm rollout canary, bundling all four reviewed libarchive CLI cores and forwarding bundler-emitted per-tool JavaScript/Wasm URLs through Consumer API v1;
- add a guarded `bootstrap` mode for brand-new npm package names, while retaining Trusted Publisher OIDC + staged publishing for every version after the first package creation;
- replace the jq-specific live npm smoke harness with a reusable Vite/Chromium smoke runner and add a real in-browser `bsdtar` extraction fixture for libarchive;

## v0.12.0

- make the live-registry Vite/Chromium smoke terminate deterministically by serving the production `dist/` from an in-process Node HTTP server instead of leaving a `vite preview` child process behind, and run that smoke on relevant pull requests before merge;

- fix the jq npm canary after the production Vite smoke exposed a historical-wrapper mismatch: publish the corrected distribution as `@wasm-zoo/jq@0.9.1`, keep jq 1.8.2 / builder 0.9.0 / `jq-v0.9.0` immutable, overlay the current reviewed `browser-jq.js`, and decouple npm distribution patch versions from builder versions;

- harden the v0.12 npm canary after the initial `@wasm-zoo/jq@0.9.0` bootstrap: remove direct publish/token paths, require Trusted Publisher OIDC for `npm stage publish`, and keep maintainer 2FA approval as the final registry gate;
- add a live-registry Vite/Chromium smoke test that installs the published `@wasm-zoo/jq` package into a clean app, builds production assets, verifies emitted Wasm and executes a real jq transformation in Chromium;
- add the v0.12 npm-distribution canary for `@wasm-zoo/jq`: generate a bundler-aware ESM entry from the immutable reviewed jq Release asset, bundle the core Wasm/runtime/metadata/licenses, validate `npm pack`, and add a manual pack/publish/stage workflow designed to move to npm Trusted Publishing after first-package bootstrap;

## v0.11.0

- add Consumer API v1 ESM wrappers for all published browser packages, providing a shared `load()` / `exec()` integration model for CLI-style packages while exposing libvips through `runtime.api`;
- preserve the existing `WasmZoo*` browser APIs for backward compatibility while adding `wasm-zoo.mjs` to Pages staging and future release archives;
- route package Chromium smoke tests through Consumer API v1 and add static Consumer API contract validation for all published browser packages;
- add review-only automatic promotion PRs for successful `auto` upstream candidates while keeping merge, release tags and publication manual;
- promote libvips 8.18.6 to builder 0.5.2 with its reviewed wasm-vips/Emscripten compatibility pins;
- promote ImageMagick 7.1.2-31 to builder 0.4.3 after its isolated candidate build and Chromium smoke test passed;

## v0.9.0

- add jq 1.8.2 as the sixth WASM Zoo package with exact jq/Oniguruma/Emscripten pins, a single-threaded Worker + MEMFS browser-full CLI runtime, real Chromium JSON/regex smoke tests, Playground, upstream watcher candidates, Release Health integration, corresponding source, provenance and CycloneDX SBOM assets;
- promote ImageMagick 7.1.2-30 to builder 0.4.2 after the isolated candidate build and real Chromium smoke test passed, keeping the existing browser-full feature set and Emscripten 6.0.6 toolchain while moving the reviewed source pin to the exact 7.1.2-30 commit;
- complete the v0.8.0 metadata rollout with patch-only releases FFmpeg 0.2.7, ImageMagick 0.4.1, libvips 0.5.1 and Ghostscript 0.7.1, keeping upstream pins and Wasm feature sets unchanged while publishing standalone provenance/SBOM assets;
- make Windows builds for all five packages generate the same provenance/SBOM files after browser smoke testing as the Linux/GitHub Actions path, and enforce that parity in the metadata contract check;
- publish libarchive builder 0.3.1 as the first v0.8.0 metadata-enabled canary, keeping libarchive 3.8.9 and its browser-full feature set unchanged while requiring standalone SLSA provenance and CycloneDX SBOM release assets covered by checksums;

## v0.8.0

- add Release Health Dashboard covering release workflow gates, required assets, Playground reachability, upstream freshness and supply-chain metadata state for all five published packages;
- add `site/release-health.json`, refreshed both during Pages deployment and by the daily watcher;
- generate per-profile `provenance.json` as an in-toto Statement with the SLSA Provenance v1 predicate after the real browser smoke test succeeds;
- generate per-profile CycloneDX 1.6 `sbom.cdx.json`, using exact pinned inputs and available linked/bundled dependency inventories;
- include provenance/SBOM inside metadata-enabled binary ZIPs and expose standalone `provenance-<profile>.json` / `sbom-<profile>.cdx.json` GitHub Release assets covered by `SHA256SUMS.txt`;
- add a supply-chain metadata contract fixture test for every published profile and document the v0.8.0 trust model;
- preserve pre-v0.8 package releases as valid legacy releases while explicitly reporting that standalone provenance/SBOM assets will appear on the next metadata-enabled package release;
- fix Ghostscript final linking under Emscripten 6.0.7 by enabling `DEFAULT_TO_CXX` and add a fast C++ runtime preflight before the long compile.

## v0.7.0

- add Ghostscript 10.07.1 as the fifth available WASM Zoo package, pinned to the exact official release source archive SHA-256 and corresponding GhostPDL source commit;
- add a single-threaded `browser-full` upstream `gs` CLI build with browser-oriented BMP/JPEG/PNG/PS/TIFF output-driver groups and desktop printing/display integrations disabled;
- add an isolated Worker + MEMFS browser runtime and Chromium smoke test covering real PDF → PNG rendering and PostScript → PDF conversion through `pdfwrite`;
- add Ghostscript Playground, Pages/local release staging, build/release Actions, catalog metadata, Feature Matrix and Version Gap Dashboard integration;
- ship the exact official Ghostscript source archive, AGPL license notice, build recipe and SHA-256 checksums with release handoff;
- keep automatic Ghostscript candidate substitution disabled until the watcher also captures and verifies the new release asset digest.

## v0.6.0

- add a Version Gap Dashboard to Pages showing latest upstream, Zoo pin, representative WASM build, gap state and watcher verification date;
- add normalized Native → browser Feature Matrices for FFmpeg, libarchive, ImageMagick and libvips with Included / Excluded / N/A / Optional / Unknown semantics;
- replace the weekly generic upstream check with a daily snapshot-producing Upstream Watcher that updates `site/upstream-status.json`, opens one issue per newly detected release and dispatches isolated candidate checks;
- add candidate builds for FFmpeg, libarchive and ImageMagick that temporarily substitute only the detected upstream ref/commit, run the existing browser smoke tests and never promote the reviewed pin automatically;
- mark libvips candidate updates as adapter-gated so stale wasm-vips compatibility patches cannot masquerade as a successful test of a newer libvips release;
- add representative WASM comparison metadata for ffmpeg.wasm, magick-wasm, libarchive-wasm and wasm-vips;
- fix Ghostscript tracking to use the actual `ghostpdl-downloads` release stream while Ghostscript remains planned.


- fix the libvips `browser-core` profile by explicitly disabling the `quantizr` fallback when `imagequant` is removed under upstream `-Dauto_features=enabled`;
- add the `browser-core` libvips profile for JPEG/PNG/WebP, trimming TIFF/GIF/imagequant and legacy raster loaders while preserving pthreads/SIMD and the same public API;
- add automatic raw/gzip size comparison for `browser-core` vs `browser-full`, profile selection in the Playground, and dual-profile build/release/Pages workflows;
- fix libvips license collection to extract the upstream `LICENSE` file directly from the pinned v8.18.5 commit instead of referencing a non-existent `COPYING` path;
- add a `Use in your app` section to every published package detail with required runtime files, a copyable minimal integration example and package-specific hosting/runtime notes;

## v0.5.0

- add libvips 8.18.5 as the fourth available package, exposed as a browser library API through the exact pinned wasm-vips adapter;
- pin Emscripten 6.0.7, upstream libvips v8.18.5 and both wasm-vips compatibility patch heads to immutable commits;
- add the `browser-full` libvips profile with pthreads, WebAssembly SIMD, SharedArrayBuffer/cross-origin-isolation requirements and a deliberately reduced optional delegate set;
- add a Chromium smoke test covering libvips version reporting, real PNG decode, 2×2 → 1×1 resize and JPEG encode;
- add libvips Playground, local staging, Pages release staging, build/release Actions, catalog metadata and validation.

## v0.4.0

- improve package Details with prominent Playground / integration / download actions, and move the FFmpeg Playground to the explicit `/ffmpeg-playground/` URL while keeping `/playground/` as a compatibility redirect;

- keep ImageMagick browser-full single-threaded while linking the final Wasm module at `-O1` with Emscripten function-pointer cast emulation and a 4 MiB WebAssembly stack, avoiding the Emscripten 6.0.6 O2+ Binaryen fpcast crash and the default-stack overflow;

- make the ImageMagick browser-full runtime consistently single-threaded at configure, compile and final-link time; use the standard libpng port and avoid SharedArrayBuffer/cross-origin-isolation requirements;

- fix ImageMagick browser smoke-test script escaping and add pre-build JavaScript syntax checks;

- add ImageMagick 7.1.2-29 as an available package;
- add `builders/imagemagick` with browser-full build, Chromium smoke test, release preparation and repository checks;
- add ImageMagick Playground to GitHub Pages;
- stage published ImageMagick releases into Pages/local preview;
- update catalog, README and validation logic for the third published package.
