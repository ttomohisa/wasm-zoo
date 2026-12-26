// npm-release-automation checks the ZIP, core hashes and provenance before
// invoking this hook with versions.env from the exact tagged commit.
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { readEnv, readJson, root } from "./lib.mjs";

const { values } = parseArgs({ options: { input: { type: "string" }, "versions-file": { type: "string" } } });
const dir = values.input;
assert(dir, "Missing --input");
const pins = await readEnv(values["versions-file"] || join(root, "builders/ghostscript/versions.env"));
const manifest = await readJson(join(dir, "manifest.json"));
assert.equal(manifest.package, "ghostscript");
assert.equal(manifest.profile, "browser-full");
assert.equal(manifest.build.builderVersion, pins.BUILDER_VERSION, "Ghostscript builder version mismatch");
assert.equal(manifest.upstream.version, pins.GHOSTSCRIPT_VERSION);
assert.equal(manifest.upstream.ref, pins.GHOSTSCRIPT_REF);
assert.equal(manifest.upstream.commit, pins.GHOSTSCRIPT_COMMIT);
assert.equal(manifest.upstream.releaseSourceSha256, pins.GHOSTSCRIPT_SOURCE_SHA256);
assert.equal(manifest.toolchain.version, pins.EMSDK_VERSION);
assert.equal(manifest.toolchain.commit, pins.EMSCRIPTEN_COMMIT);
assert.equal(manifest.build.binaryLicense, "AGPL-3.0-or-later");
for (const key of ["node", "worker", "workerFs", "precompile"]) {
  assert.equal(manifest.runtime[key], true, "Missing Ghostscript runtime feature: " + key);
}
const sbom = await readJson(join(dir, "sbom.cdx.json"));
assert.equal(sbom.metadata.component.name, manifest.package);
assert.equal(sbom.metadata.component.version, pins.GHOSTSCRIPT_VERSION);
assert(sbom.metadata.component.licenses.some(item => item.license?.name === manifest.build.binaryLicense));
const features = await readJson(join(dir, "features.json"));
assert.equal(features.cli, "gs");
for (const device of ["png16m", "jpeg", "bmp16m", "tiff24nc", "pdfwrite", "pdfimage24", "txtwrite", "ps2write"]) {
  assert(features.devicesExpected.includes(device), "Missing output device: " + device);
}

const notices = join(dir, "THIRD-PARTY-LICENSES");
const inventory = (await readFile(join(notices, "INDEX.txt"), "utf8")).trim().split(/\r?\n/);
for (const entry of ["LICENSE", "doc/COPYING", "jpeg/README", "freetype/docs/FTL.TXT", "DroidSansFallback.NOTICE"]) {
  assert(inventory.includes(entry), "Missing Ghostscript notice in inventory: " + entry);
}
for (const entry of inventory) {
  const filename = entry.replace(/[ /]/g, "_");
  assert(filename && !filename.includes("\\") && filename !== "." && filename !== "..");
  const file = await stat(join(notices, filename));
  assert(file.isFile() && file.size > 0, "Invalid Ghostscript notice: " + filename);
}
const read = file => readFile(join(notices, file), "utf8");
assert.equal(await readFile(join(dir, "LICENSE-Ghostscript.txt"), "utf8"), await read("LICENSE"));
assert.match(await read("doc_COPYING"), /GNU AFFERO GENERAL PUBLIC LICENSE/);
assert.match(await read("ACKNOWLEDGMENTS.txt"), /Independent JPEG Group/);
assert.match(await read("Resource_CMap-NOTICES.txt"), /Adobe-Japan1/);
console.log("[OK] Verified Ghostscript", pins.BUILDER_VERSION, "source, runtime, devices and", inventory.length, "license entries");
