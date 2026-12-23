// Browser adapter for the pinned comparison dependency. Never bundled in QPDF.
let stdout = [], stderr = [];
// 0.3.1 binds console directly in the generated factory.
console.log = (...parts) => stdout.push(parts.join(" "));
console.error = (...parts) => stderr.push(parts.join(" "));
importScripts("/peer/qpdf.js");
const ready = Module({
  locateFile: () => "/peer/qpdf.wasm",
  noInitialRun: true
});

self.onmessage = async ({ data: { args, files, outputs } }) => {
  try {
    const core = await ready;
    const fs = core.FS;
    stdout = [];
    stderr = [];
    for (const file of files) {
      if (file.data instanceof Blob) {
        fs.mkdir("/large");
        fs.mount(core.WORKERFS, { blobs: [{ name: "in.pdf", data: file.data }] }, "/large");
      } else fs.writeFile(file.name, file.data, { canOwn: true });
    }
    const exitCode = core.callMain(args);
    if (exitCode !== 0) throw new Error("Peer CLI exited with status " + exitCode);
    const result = outputs.map(name => ({ name, data: fs.readFile(name) }));
    for (const file of [...files, ...result]) {
      if (file.data instanceof Blob) {
        fs.unmount("/large");
        fs.rmdir("/large");
      } else fs.unlink(file.name);
    }
    self.postMessage({ exitCode, stdout: stdout.join("\n"), stderr: stderr.join("\n"), files: result },
      result.map(file => file.data.buffer));
  } catch (error) {
    self.postMessage({ error: JSON.stringify({ args, message: error.message, errno: error.errno, stdout, stderr }) });
  }
};
