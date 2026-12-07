import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const script = readFileSync(new URL("../builders/libvips/scripts/build-full.sh", import.meta.url), "utf8").match(/python3 - <<'PY'\r?\n([\s\S]*?)\r?\nPY/)[1];
for (const branch of ["$VERSION_VIPS", "8.19"]) {
  test(`replaces ${branch} adapter patch download with the immutable patch`, () => {
    const dir = mkdtempSync(join(tmpdir(), "libvips-recipe-"));
    try {
      const recipe = join(dir, "build.sh");
      writeFileSync(recipe, `curl -Ls https://github.com/libvips/libvips/compare/v$VERSION_VIPS...kleisauke:wasm-vips-${branch}.patch | patch -p1\n`);
      const code = script.replace("Path('/src/wasm-vips/build.sh')", `Path(${JSON.stringify(recipe)})`);
      const run = spawnSync(process.platform === "win32" ? "python" : "python3", ["-c", code], { encoding: "utf8" });
      assert.equal(run.status, 0, run.stderr);
      assert.equal(readFileSync(recipe, "utf8").replaceAll("\r\n", "\n"), "patch -p1 < /opt/libvips-wasm.patch\n");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
}

