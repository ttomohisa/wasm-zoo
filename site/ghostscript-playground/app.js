const $ = selector => document.querySelector(selector);
const runButton = $("#run"), loadButton = $("#load-core"), sampleButton = $("#sample");
const input = $("#input-file"), argsInput = $("#args"), outputInput = $("#output-name");
const logHost = $("#log"), status = $("#runtime-status"), coreStatus = $("#core-status");
const downloadArea = $("#download-area"), preview = $("#preview");
const example = $("#example"), exampleCode = $("#example-code"), copyButton = $("#copy-example");
const presetButtons = document.querySelectorAll("[data-preset]");
const objectUrls = [];
let base, manifest, loading, active;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "—";
  const units = ["B", "KiB", "MiB", "GiB"];
  let u = 0;
  while (bytes >= 1024 && u < units.length - 1) { bytes /= 1024; u++; }
  return bytes.toFixed(u === 0 ? 0 : bytes >= 10 ? 1 : 2) + " " + units[u];
}

function splitArgs(text) {
  const out = [];
  let cur = "", quote = "", escape = false;
  for (const ch of text.trim()) {
    if (escape) { cur += ch; escape = false; continue; }
    if (ch === "\\") { escape = true; continue; }
    if (quote) { if (ch === quote) quote = ""; else cur += ch; continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (/\s/.test(ch)) { if (cur) out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (quote || escape) throw new Error("Check quotes and backslashes in the arguments.");
  if (cur) out.push(cur);
  return out;
}

function log(message, stream = "info") {
  const line = document.createElement("div");
  line.className = "log-line " + stream;
  line.textContent = message;
  logHost.append(line);
  logHost.scrollTop = logHost.scrollHeight;
}

function setCore(text, state) {
  coreStatus.textContent = text;
  coreStatus.dataset.state = state;
}

async function read(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error("Cannot load " + path + " (HTTP " + response.status + ")");
  return response;
}

async function loadRuntime() {
  if (!loading) {
    setCore("Loading…", "working");
    loading = import(new URL("wasm-zoo.mjs", base).href)
      .then(api => api.load({ precompile: manifest.runtime?.precompile === true }))
      .then(runtime => {
        setCore("Loaded", "ready");
        loadButton.textContent = "Unload Ghostscript";
        return runtime;
      }).catch(error => {
        loading = undefined;
        setCore("Load failed", "error");
        throw error;
      });
  }
  return loading;
}

function clearOutput() {
  for (const url of objectUrls.splice(0)) URL.revokeObjectURL(url);
  downloadArea.replaceChildren();
  preview.replaceChildren();
}

function showFiles(files) {
  const types = {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
    pdf: "application/pdf", ps: "application/postscript", txt: "text/plain"
  };
  for (const file of files) {
    const type = types[file.name.toLowerCase().split(".").pop()] || "application/octet-stream";
    const url = URL.createObjectURL(new Blob([file.data], { type }));
    objectUrls.push(url);
    const link = document.createElement("a");
    link.className = "download-button";
    link.href = url;
    link.download = file.name.replace(/^\/+/, "").replaceAll("/", "__") || "output.bin";
    link.textContent = link.download + " · " + formatBytes(file.data.byteLength);
    downloadArea.append(link);
    if (preview.childElementCount) continue;
    if (type.startsWith("image/")) {
      const img = new Image();
      img.src = url;
      img.alt = "Ghostscript output preview";
      preview.append(img);
    } else if (type === "text/plain") {
      const pre = document.createElement("pre");
      pre.textContent = new TextDecoder().decode(file.data.subarray(0, 8192));
      preview.append(pre);
    }
  }
}

const page = "-dFirstPage=1 -dLastPage=1 -r150 ";
const presets = {
  render: [page + "-sDEVICE=png16m", "page.png"],
  jpeg: [page + "-sDEVICE=jpeg -dJPEGQ=85", "page.jpg"],
  optimize: ["-sDEVICE=pdfwrite -dPDFSETTINGS=/ebook", "optimized.pdf"],
  gray: ["-sDEVICE=pdfwrite -sColorConversionStrategy=Gray", "gray.pdf"],
  raster: ["-sDEVICE=pdfimage24 -r150", "raster.pdf"],
  text: ["-sDEVICE=txtwrite -dTextFormat=3", "text.txt"],
  pspdf: ["-sDEVICE=pdfwrite", "output.pdf"],
  pdfps: ["-sDEVICE=ps2write", "output.ps"],
  version: ["--version", "unused.bin"]
};

// Only offer snippets for known presets. Never copy filenames, user-supplied
// PostScript or edited CLI arguments into executable JavaScript.
const examples = {
  render: ["renderPage", "png", "{ page: 1, dpi: 150 }"],
  jpeg: ["renderPage", "jpeg", '{ page: 1, dpi: 150, format: "jpeg", jpegQuality: 85 }'],
  optimize: ["compressPdf", "pdf", '{ preset: "ebook" }'],
  gray: ["grayscalePdf", "pdf"],
  raster: ["rasterizePdf", "pdf", "{ dpi: 150 }"],
  text: ["extractText", "text"],
  pspdf: ["postscriptToPdf", "pdf"],
  pdfps: ["pdfToPostscript", "ps"]
};
function showExample(key) {
  example.hidden = !examples[key];
  if (example.hidden) return;
  const [fn, output, options] = examples[key];
  const args = options ? "file,\n  " + options + "\n" : "file";
  exampleCode.textContent = "import { " + fn + " }\n  from \"@wasm-zoo/ghostscript\";\n\n" +
    "const " + output + " = await " + fn + "(" + args + ");";
  copyButton.textContent = "Copy code";
}
copyButton.addEventListener("click", async () => {
  const code = exampleCode.textContent;
  try {
    await navigator.clipboard.writeText(code);
    if (exampleCode.textContent === code) copyButton.textContent = "Copied";
  } catch {
    if (exampleCode.textContent !== code) return;
    const range = document.createRange();
    range.selectNodeContents(exampleCode);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyButton.textContent = "Code selected";
  }
});

function selectPreset(key) {
  const [args, output] = presets[key];
  argsInput.value = key === "version" ? args :
    "-dSAFER -dBATCH -dNOPAUSE " + args + " -sOutputFile={output} {input}";
  outputInput.value = "/out/" + output;
  input.accept = key === "pspdf" ? ".ps,.eps,application/postscript" : "application/pdf,.pdf";
  for (const button of presetButtons) button.setAttribute("aria-pressed", String(button.dataset.preset === key));
  showExample(key);
}

async function sample(gs, options) {
  const ps = await (await read("./sample.ps")).blob();
  const pdf = await gs.postscriptToPdf(ps, options);
  const image = await gs.renderPage(pdf, { ...options, dpi: 150 });
  const files = new DataTransfer();
  files.items.add(new File([pdf], "proof.pdf", { type: "application/pdf" }));
  input.files = files.files;
  selectPreset("render");
  showFiles([{ name: "proof.pdf", data: pdf }, { name: "proof.png", data: image }]);
  log("Created proof.pdf and rendered page 1. The PDF is ready for another conversion.", "success");
}

async function command(gs, options) {
  const file = input.files[0];
  const output = outputInput.value.trim() || "/out/output.bin";
  const path = "/input/" + (file?.name || "input.bin").replace(/[\\/]+/g, "_");
  const args = splitArgs(argsInput.value).map(arg =>
    arg.replace(/\{(input|output)\}/g, (_, key) => key === "input" ? path : output));
  log("$ gs " + args.join(" "), "command");
  const result = await gs.exec(args, {
    ...options, files: file ? [{ name: path, data: file }] : [],
    dirs: ["/input", "/out"], outputs: [output], collectDirs: ["/out"]
  });
  showFiles(result.files);
  if (file?.size && /\.pdf$/i.test(file.name) && result.files.length === 1 && /\.pdf$/i.test(result.files[0].name)) {
    const delta = (result.files[0].data.byteLength / file.size - 1) * 100;
    log("PDF size change " + (delta > 0 ? "+" : "") + delta.toFixed(1) + "%");
  }
  log("Completed with exit code " + result.exitCode + ".", "success");
}

async function run(action) {
  if (active) { active.abort(); return; }
  const controls = [loadButton, sampleButton, input, argsInput, outputInput, ...presetButtons];
  for (const control of controls) control.disabled = true;
  active = new AbortController();
  const { signal } = active;
  if (action) {
    clearOutput();
    runButton.textContent = "Cancel";
    runButton.dataset.running = "true";
  } else runButton.disabled = true;
  try {
    if (action === command && argsInput.value.includes("{input}") && !input.files[0]) {
      throw new Error("Choose a local file or try the sample PDF.");
    }
    const gs = await loadRuntime();
    if (!action || signal.aborted) return;
    const before = performance.now();
    await action(gs, {
      signal, timeoutMs: 60_000,
      onLog: ({ stream, message }) => log(message, stream),
      onInput: ({ mode, size }) => log("Reading " + formatBytes(size) + " through " + mode.toUpperCase())
    });
    log("Finished in " + Math.round(performance.now() - before) + " ms.");
  } catch (error) {
    if (!signal.aborted) log(error.message || String(error), "error");
  } finally {
    if (signal.aborted) log("Cancelled.");
    active = null;
    for (const control of controls) control.disabled = false;
    runButton.disabled = false;
    runButton.textContent = "Run command";
    delete runButton.dataset.running;
    if (action && !signal.aborted) {
      const result = preview.childElementCount ? preview : logHost;
      result.scrollIntoView({ block: "center" });
    }
  }
}

for (const button of presetButtons) button.addEventListener("click", () => selectPreset(button.dataset.preset));
for (const field of [argsInput, outputInput]) field.addEventListener("input", () => {
  for (const button of presetButtons) button.setAttribute("aria-pressed", "false");
  example.hidden = true;
});
loadButton.addEventListener("click", async () => {
  if (!loading) return run();
  (await loading).dispose();
  loading = undefined;
  loadButton.textContent = "Load Ghostscript";
  setCore("Not loaded", "idle");
});
sampleButton.addEventListener("click", () => run(sample));
runButton.addEventListener("click", () => run(command));

try {
  const catalog = await (await read("../catalog.json")).json();
  const { upstream, npm } = catalog.packages.find(pkg => pkg.slug === "ghostscript");
  const guide = $("#package-guide");
  if (npm.nextVersion && npm.nextVersion === npm.development?.version) {
    guide.href = "https://github.com/ttomohisa/wasm-zoo/tree/main/builders/ghostscript#build-and-test";
    guide.textContent = "Build " + npm.nextVersion + " locally for this API · npm is at " + npm.version;
  } else {
    guide.href = "https://www.npmjs.com/package/@wasm-zoo/ghostscript";
    guide.textContent = "Install @wasm-zoo/ghostscript " + npm.version + " from npm";
  }
  base = new URL("../assets/ghostscript/" + upstream.version + "/browser-full/", location.href);
  manifest = await (await read(new URL("manifest.json", base))).json();
  const summary = $("#manifest-summary");
  summary.replaceChildren();
  for (const value of [manifest.profileLabel || "Browser Full", "Ghostscript " + manifest.upstream.version,
    "Wasm " + formatBytes(manifest.files["gs-core.wasm"].bytes),
    "gzip " + formatBytes(manifest.files["gs-core.wasm.gz"]?.bytes)]) {
    const item = document.createElement(summary.childElementCount ? "span" : "strong");
    item.textContent = value;
    summary.append(item);
  }
  $("#version").textContent = manifest.upstream.version;
  document.title = "Ghostscript " + manifest.upstream.version + " Playground · WASM Zoo";
  status.textContent = manifest.runtime?.workerFs ? "Ready · MEMFS + WORKERFS" : "Ready · MEMFS";
  status.dataset.state = "ready";
  runButton.disabled = loadButton.disabled = sampleButton.disabled = false;
  selectPreset("render");
} catch (error) {
  status.textContent = error.message;
  status.dataset.state = "error";
  setCore("Unavailable", "error");
}
