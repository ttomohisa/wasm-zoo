// Only used by compare.mjs. Each published peer keeps a live Emscripten
// instance, as in a hand-written wrapper that removes files between jobs.
let stdout, stderr;
const print = line => stdout.push(String(line));
const printErr = line => stderr.push(String(line));
console.log = print;
console.error = printErr;

async function load() {
  let factory;
  if (location.pathname.startsWith("/jspawn/")) {
    importScripts("./gs.js");
    factory = self.Module;
  } else {
    factory = (await import("./gs.js")).default;
  }
  return factory({ locateFile: () => "./gs.wasm", noInitialRun: true, print, printErr });
}

let ready, mountedSize;
self.onmessage = async ({ data: { args, files, outputs, mounted } }) => {
  stdout = [];
  stderr = [];
  try {
    const gs = await (ready ??= load());
    for (const { name, data } of files) {
      if (mounted) {
        // This version of jspawn exports mount but no public unmount.
        // Each block uses one immutable PDF. Retain its mount until the
        // worker closes, giving this peer a warm, already-mounted input.
        if (!(data instanceof Blob) || name !== "/input.pdf") throw new Error("Expected one PDF Blob");
        if (mountedSize === undefined) {
          gs.FS.mkdir("/source");
          gs.FS.mount(gs.WORKERFS, { blobs: [{ name: "input.pdf", data }] }, "/source");
          gs.FS.symlink("/source/input.pdf", name);
          mountedSize = data.size;
        }
        if (mountedSize !== data.size) throw new Error("Unexpected change in the mounted input");
        continue;
      }
      const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
      gs.FS.writeFile(name, bytes, { canOwn: true });
    }
    const exitCode = gs.callMain(args);
    if (exitCode !== 0) throw new Error("CLI exited with status " + exitCode);
    const result = outputs.map(name => ({ name, data: gs.FS.readFile(name) }));
    if (!mounted) for (const { name } of files) gs.FS.unlink(name);
    for (const { name } of result) gs.FS.unlink(name);
    self.postMessage({
      exitCode, files: result, stdout: stdout.join("\n"), stderr: stderr.join("\n")
    }, result.map(file => file.data.buffer));
  } catch (error) {
    self.postMessage({ error: [error.message, ...stdout, ...stderr].join("\n") });
  }
};
