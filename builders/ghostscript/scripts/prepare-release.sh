#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck disable=SC1091
source "$ROOT/versions.env"
PROFILE=browser-full
DIST="$ROOT/dist/$PROFILE"
RELEASE="$ROOT/release"
node "$ROOT/../../scripts/verify-npm-ghostscript-release.mjs" --input "$DIST"
rm -rf "$RELEASE" && mkdir -p "$RELEASE"
for file in browser-ghostscript.js wasm-zoo.mjs wasm-zoo.d.mts gs-core.js gs-core.wasm manifest.json features.json provenance.json sbom.cdx.json ghostscript-config.txt BUILDINFO.txt LICENSE-Ghostscript.txt; do
  [[ -s "$DIST/$file" ]] || { echo "Missing release input: $file" >&2; exit 1; }
done
[[ -s "$DIST/THIRD-PARTY-LICENSES/INDEX.txt" ]] || { echo "Missing third-party license inventory" >&2; exit 1; }
binary="ghostscript-${PROFILE}-${GHOSTSCRIPT_VERSION}-zoo-${BUILDER_VERSION}.zip"
(
  cd "$DIST"
  zip -X -9 -q -r "$RELEASE/$binary" browser-ghostscript.js wasm-zoo.mjs wasm-zoo.d.mts gs-core.js gs-core.wasm manifest.json features.json provenance.json sbom.cdx.json ghostscript-config.txt BUILDINFO.txt LICENSE-Ghostscript.txt THIRD-PARTY-LICENSES
)
cp "$DIST/provenance.json" "$RELEASE/provenance-browser-full.json"
cp "$DIST/sbom.cdx.json" "$RELEASE/sbom-browser-full.cdx.json"
source_asset="ghostscript-sources-${GHOSTSCRIPT_VERSION}-zoo-${BUILDER_VERSION}.tar.gz"
source_archive="$DIST/source/ghostscript-${GHOSTSCRIPT_VERSION}.tar.xz"
[[ -s "$source_archive" ]] || { echo "Missing exact Ghostscript release source archive: $source_archive" >&2; exit 1; }
echo "$GHOSTSCRIPT_SOURCE_SHA256  $source_archive" | sha256sum -c -
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
bundle="ghostscript-sources-${GHOSTSCRIPT_VERSION}-zoo-${BUILDER_VERSION}"
recipe="$tmp/$bundle/recipe"
# Preserve the paths used by Docker, build.sh and the metadata generator.
builder="$recipe/builders/ghostscript"
mkdir -p "$builder"/{docker,profiles/browser-full,runtime,scripts,tests/fixtures,tests/next/app} "$recipe/scripts" "$recipe/packages/ghostscript"
cp "$source_archive" "$DIST/BUILDINFO.txt" "$DIST/LICENSE-Ghostscript.txt" "$tmp/$bundle/"
cp "$ROOT"/{.dockerignore,versions.env,build.sh,README.md} "$builder/"
cp "$ROOT"/docker/{Dockerfile,.gitignore} "$builder/docker/"
cp "$ROOT/profiles/browser-full/profile.env" "$builder/profiles/browser-full/"
cp "$ROOT"/runtime/{browser-ghostscript.js,wasm-zoo.mjs,wasm-zoo.d.mts,index.d.mts,node.mjs} "$builder/runtime/"
cp "$ROOT"/scripts/{build-full.sh,fetch-ghostscript.sh,stage-notices.py,smoke-test.mjs,prepare-release.sh,build.ps1} "$builder/scripts/"
cp "$ROOT"/tests/{smoke-test.html,operations.test.mjs} "$builder/tests/"
cp "$ROOT/tests/fixtures/smoke-input.pdf" "$builder/tests/fixtures/"
# Include the package tests and font mapping example, excluding installed
# dependencies, user files and any local Next.js or benchmark output.
cp "$ROOT"/tests/next/{*.mjs,*.mts,*.js,package.json,tsconfig.json,tsconfig.contract.json,tsconfig.node.json} "$builder/tests/next/"
cp "$ROOT"/tests/next/app/*.tsx "$builder/tests/next/app/"
cp "$ROOT"/../../scripts/{generate-build-metadata.mjs,prepare-npm-package.mjs,verify-npm-ghostscript-release.mjs,lib.mjs} "$recipe/scripts/"
cp "$ROOT"/../../packages/ghostscript/{package.json,README.npm.md,MIGRATION.md} "$recipe/packages/ghostscript/"
cp "$ROOT"/../../{LICENSE,VERSION} "$recipe/"
cat > "$tmp/$bundle/REBUILD.txt" <<EOF
Use Docker Buildx, Node.js 22 or later and a local Chromium browser.
Run from this directory. The builder checks the archive SHA-256 before use.

cp ghostscript-$GHOSTSCRIPT_VERSION.tar.xz recipe/builders/ghostscript/docker/
cd recipe
bash builders/ghostscript/build.sh browser-full
node scripts/prepare-npm-package.mjs --slug ghostscript --development true --input builders/ghostscript/dist/browser-full --output artifacts/dev
npm pack ./artifacts/dev --ignore-scripts
EOF
tar --sort=name --owner=0 --group=0 --numeric-owner --mtime=@0 -czf "$RELEASE/$source_asset" -C "$tmp" "$bundle"
(
  cd "$RELEASE"
  sha256sum "$binary" "$source_asset" provenance-browser-full.json sbom-browser-full.cdx.json > SHA256SUMS.txt
)
printf '[OK] release assets prepared in %s\n' "$RELEASE"
