import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { root, readJson } from "./lib.mjs";

const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i];
  const value = process.argv[i + 1];
  if (!key?.startsWith("--") || value == null) throw new Error(`Invalid argument near ${key || "<end>"}`);
  args[key.slice(2)] = value;
}
for (const key of ["slug", "input", "output"]) if (!args[key]) throw new Error(`Missing --${key}`);

const pkg = await readJson(path.join(root, "packages", args.slug, "package.json"));
const npm = pkg.npm;
if (args.preview === "true" && npm?.nextVersion) npm.version = npm.nextVersion;
if (!npm?.package || !npm?.version || !npm?.profile || !npm?.runtime) {
  throw new Error(`${args.slug} does not declare a complete npm distribution contract`);
}
const profile = args.profile || npm.profile;
if (profile !== npm.profile) throw new Error(`${args.slug} npm distribution currently supports only ${npm.profile}`);
const profileMeta = pkg.profiles?.find((entry) => entry.id === profile);
if (!profileMeta) throw new Error(`${args.slug} package metadata does not declare ${profile}`);
const input = path.resolve(args.input);
const development = args.development === "true";
if (development) {
  if (!npm.development?.version || !npm.development.licenses?.length || args.preview === "true") {
    throw new Error("A local build requires a development version and license inventory");
  }
  npm.version = npm.development.version;
}
const source = development ? {} : npm.source || {};
const sourceUpstreamVersion = source.upstreamVersion || pkg.upstream.version;
const sourceBuilderVersion = source.builderVersion || pkg.zoo.builderVersion;
const sourceReleaseTag = development ? null : source.releaseTag || pkg.release.tag;
const sourceReleaseAsset = development ? null : source.releaseAsset || profileMeta.releaseAsset;

const runtime = npm.runtime;
// Compiled modules require a matching instantiateWasm launcher. Reject an
// older release before a new wrapper can be packed around incompatible files.
if (development || runtime.precompile) {
  const manifest = await readJson(path.join(input, "manifest.json"));
  if (manifest.package !== args.slug || manifest.profile !== profile ||
      manifest.upstream?.version !== sourceUpstreamVersion || manifest.build?.builderVersion !== sourceBuilderVersion ||
      (runtime.precompile && !manifest.runtime?.precompile) ||
      (profileMeta.workerFs && !manifest.runtime?.workerFs) ||
      (runtime.nodeEntry && !manifest.runtime?.node)) {
    throw new Error("Incompatible build for " + npm.package + ". Check the core version and runtime features.");
  }
  for (const { coreJs, wasm } of runtime.assets) {
    for (const name of [coreJs, wasm]) {
      const digest = createHash("sha256").update(await fs.readFile(path.join(input, name))).digest("hex");
      if (digest !== manifest.files?.[name]?.sha256) throw new Error("Build digest mismatch: " + name);
    }
  }
}
const classicScript = runtime.classicScript;
const assets = Array.isArray(runtime.assets) ? runtime.assets : [];
if (!classicScript || !["single", "tool-map"].includes(runtime.assetMode) || assets.length === 0) {
  throw new Error(`${args.slug} npm.runtime is incomplete`);
}
if (runtime.assetMode === "single" && assets.length !== 1) {
  throw new Error(`${args.slug} single-asset npm runtime must declare exactly one asset pair`);
}
for (const asset of assets) {
  if (!asset?.id || !asset?.coreJs || !asset?.wasm) throw new Error(`${args.slug} npm runtime asset is incomplete`);
}

const packageFiles = npm.packageFiles || {};
const required = Array.isArray(packageFiles.required) ? packageFiles.required : [];
const optional = Array.isArray(packageFiles.optional) ? packageFiles.optional : [];
const requiredDirs = Array.isArray(packageFiles.requiredDirs) ? packageFiles.requiredDirs : [];
const optionalDirs = Array.isArray(packageFiles.optionalDirs) ? packageFiles.optionalDirs : [];
if (!required.length) throw new Error(`${args.slug} npm.packageFiles.required is empty`);

const output = path.resolve(args.output);
for (const rel of required) {
  const stat = await fs.stat(path.join(input, rel)).catch(() => null);
  if (!stat?.isFile()) throw new Error(`Missing npm package input: ${rel}`);
}
for (const rel of requiredDirs) {
  if (development && rel === "LICENSES") continue;
  const stat = await fs.stat(path.join(input, rel)).catch(() => null);
  if (!stat?.isDirectory()) throw new Error(`Missing npm package input directory: ${rel}`);
}

await fs.rm(output, { recursive: true, force: true });
await fs.mkdir(output, { recursive: true });
for (const rel of [...required, ...optional]) {
  const src = path.join(input, rel);
  const stat = await fs.stat(src).catch(() => null);
  if (!stat?.isFile()) continue;
  const dst = path.join(output, rel);
  await fs.mkdir(path.dirname(dst), { recursive: true });
  await fs.copyFile(src, dst);
}
for (const rel of [...requiredDirs, ...optionalDirs]) {
  if (development && rel === "LICENSES") {
    await fs.mkdir(path.join(output, rel));
    for (const name of npm.development.licenses) {
      await fs.copyFile(path.join(input, name), path.join(output, rel, name));
    }
    continue;
  }
  const src = path.join(input, rel);
  const stat = await fs.stat(src).catch(() => null);
  if (!stat?.isDirectory()) continue;
  const dst = path.join(output, rel);
  await fs.cp(src, dst, { recursive: true });
}

// Release binary/core assets remain immutable. Distribution wrappers are overlaid from
// the reviewed current source so npm/bundler-only fixes do not rewrite old Releases.
await fs.copyFile(path.join(root, "builders", args.slug, "runtime", classicScript), path.join(output, classicScript));
// A CLI release can use a separate reviewed consumer entry while keeping the
// public npm export stable at ./wasm-zoo.mjs.
const consumerScript = runtime.consumerScript || "wasm-zoo.mjs";
await fs.copyFile(path.join(root, "builders", args.slug, "runtime", consumerScript), path.join(output, "wasm-zoo.mjs"));
// Adjacent .d.mts files resolve for both .mjs exports under NodeNext and bundler.
const declarations = npm.types ? ["index.d.mts", "wasm-zoo.d.mts"] : [];
const overlays = runtime.nodeEntry ? [...declarations, runtime.nodeEntry] : declarations;
for (const file of overlays) {
  await fs.copyFile(path.join(root, "builders", args.slug, "runtime", file), path.join(output, file));
}
if (runtime.workerScript) {
  // Worker must accompany the current reviewed wrapper; the original
  // upstream CLI binary, manifest, provenance and SBOM remain immutable.
  if (!required.includes(runtime.workerScript)) throw new Error("Declared npm worker must be required in its binary archive");
  await fs.copyFile(path.join(root, "builders", args.slug, "runtime", runtime.workerScript), path.join(output, runtime.workerScript));
}
await fs.copyFile(path.join(root, "LICENSE"), path.join(output, "LICENSE.wasm-zoo.txt"));

function generateEntry() {
  const lines = [
    `// npm/bundler entry for ${npm.package}.`,
    "// Static URL expressions intentionally let modern bundlers emit the core assets.",
    `import "./${classicScript}";`
  ];

  if (runtime.assetMode === "single") {
    const asset = assets[0];
    const errors = runtime.errorExports ?? [];
    if (!errors.every(name => /^[A-Z][A-Za-z0-9]*Error$/.test(name))) throw new Error("Invalid error export");
    lines.push(
      'import { API_VERSION, packageInfo, isSupported, load as loadSelfHosted } from "./wasm-zoo.mjs";',
      ...(errors.length ? [`import { ${errors.join(", ")} } from "./wasm-zoo.mjs";`, `export { ${errors.join(", ")} };`] : []),
      "",
      "export { API_VERSION, packageInfo, isSupported };",
      `export const distributionProfile = ${JSON.stringify(profile)};`,
      "export const assets = Object.freeze({",
      `  coreJsUrl: new URL("./${asset.coreJs}", import.meta.url).href,`,
      `  wasmUrl: new URL("./${asset.wasm}", import.meta.url).href${runtime.workerScript ? "," : ""}`,
      ...(runtime.workerScript ? [
        `  workerUrl: new URL("./${runtime.workerScript}", import.meta.url).href`
      ] : []),
      "});",
      "",
      "export async function load(options = {}) {",
      "  if (options.profile && options.profile !== distributionProfile) {",
      `    throw new RangeError(${JSON.stringify(npm.package)} + " bundles only " + distributionProfile + "; requested " + options.profile);`,
      "  }",
      "  return loadSelfHosted({",
      "    ...options,",
      "    profile: distributionProfile,",
      ...(runtime.precompile ? ["    precompile: !(options.coreJsUrl || options.wasmUrl),"] : []),
      "    coreJsUrl: options.coreJsUrl || assets.coreJsUrl,",
      `    wasmUrl: options.wasmUrl || assets.wasmUrl${runtime.workerScript ? "," : ""}`,
      ...(runtime.workerScript ? [
        "    workerUrl: options.workerUrl || assets.workerUrl"
      ] : []),
      "  });",
      "}",
      ""
    );
    const operations = runtime.operations ?? [];
    if (operations.length) {
      if (!operations.every(name => /^[a-z][a-zA-Z0-9]*$/.test(name))) throw new Error("Invalid npm operation name");
      if (runtime.sharedOperations) {
        lines.push(
          'import { createSharedOperations } from "./wasm-zoo.mjs";',
          `export const { ${operations.join(", ")} } = createSharedOperations(load);`,
          ""
        );
      } else lines.push(
        "function oneShot(method) {",
        "  return async (...args) => {",
        "    const runtime = await load();",
        "    try { return await runtime[method](...args); }",
        "    finally { runtime.dispose(); }",
        "  };",
        "}",
        ...operations.map(name => `export const ${name} = oneShot(${JSON.stringify(name)});`),
        ""
      );
    }
    const exports = ["API_VERSION", "packageInfo", "isSupported", "distributionProfile", "assets", "load", ...errors, ...operations];
    lines.push(`export default Object.freeze({ ${exports.join(", ")} });`);
  } else {
    lines.push(
      'import { API_VERSION, TOOLS, packageInfo, isSupported, load as loadSelfHosted } from "./wasm-zoo.mjs";',
      "",
      "export { API_VERSION, TOOLS, packageInfo, isSupported };",
      `export const distributionProfile = ${JSON.stringify(profile)};`,
      "export const assets = Object.freeze({"
    );
    assets.forEach((asset, index) => {
      lines.push(
        `  ${JSON.stringify(asset.id)}: Object.freeze({`,
        `    coreJsUrl: new URL("./${asset.coreJs}", import.meta.url).href,`,
        `    wasmUrl: new URL("./${asset.wasm}", import.meta.url).href`,
        `  })${index === assets.length - 1 ? "" : ","}`
      );
    });
    lines.push(
      "});",
      "",
      "export async function load(options = {}) {",
      "  if (options.profile && options.profile !== distributionProfile) {",
      `    throw new RangeError(${JSON.stringify(npm.package)} + " bundles only " + distributionProfile + "; requested " + options.profile);`,
      "  }",
      "  return loadSelfHosted({",
      "    ...options,",
      "    profile: distributionProfile,",
      "    toolAssets: options.toolAssets || assets",
      "  });",
      "}",
      "",
      "export default Object.freeze({ API_VERSION, TOOLS, packageInfo, isSupported, distributionProfile, assets, load });"
    );
  }
  return `${lines.join("\n")}\n`;
}
await fs.writeFile(path.join(output, npm.entry || "index.mjs"), generateEntry());

const license = `WASM Zoo npm distribution notice\n\n` +
  `The WASM Zoo wrapper/integration code is licensed under the MIT License; see LICENSE.wasm-zoo.txt.\n\n` +
  `The bundled ${pkg.name} WebAssembly distribution contains upstream software under its own licenses.\n` +
  (development
    ? `Upstream and linked-component notices, build metadata, provenance and SBOM are bundled alongside this file.\n`
    : `Upstream and linked-component notices from the reviewed Release are bundled alongside this file.\n` +
      `Build metadata, provenance and SBOM files from the reviewed immutable Release are included in this package.\n`);
await fs.writeFile(path.join(output, "LICENSE"), license);

const docs = npm.docs || {};
const example = docs.example || `import { load } from "${npm.package}";\nconst runtime = await load();`;
const emitted = assets.flatMap((asset) => [asset.coreJs, asset.wasm]).map((file) => `\`${file}\``).join(", ");
const readme = docs.readmeTemplate
  ? (await fs.readFile(path.join(root, "packages", args.slug, "README.npm.md"), "utf8"))
      .replaceAll("{{upstreamVersion}}", sourceUpstreamVersion)
      .replaceAll("{{installSpec}}", development ? "./" + npm.package.slice(1).replace("/", "-") + "-" + npm.version + ".tgz" : npm.package)
      .replaceAll("{{sourceBuild}}", development ? "a private local development build" :
        `[${sourceReleaseTag} ${profile} build](https://github.com/ttomohisa/wasm-zoo/releases/tag/${sourceReleaseTag})`)
      .replaceAll("{{releaseTag}}", sourceReleaseTag)
  : `# ${npm.package}\n\n` +
  `${docs.description || `Unofficial WASM Zoo distribution of ${pkg.name} for browsers.`} ` +
  `This package is backed by ${pkg.name} ${sourceUpstreamVersion}, Zoo builder ${sourceBuilderVersion}, and the reviewed ${profile} Release asset.\n\n` +
  `## Install\n\n\`\`\`bash\nnpm install ${npm.package}\n\`\`\`\n\n` +
  `## Use\n\n\`\`\`js\n${example}\n\`\`\`\n\n` +
  `The default entry imports the reviewed browser wrapper and uses static \`new URL(..., import.meta.url)\` references so modern bundlers can emit ${emitted}. ` +
  `For manual/self-hosted deployments use \`${npm.package}/self-hosted\` and the Consumer API v1 \`baseUrl\` contract.\n\n` +
  `${docs.runtimeNote || ""}\n`;
await fs.writeFile(path.join(output, "README.md"), readme);
for (const guide of docs.guides ?? []) {
  if (!/^[A-Z_]+\.md$/.test(guide)) throw new Error("Invalid npm guide name");
  await fs.copyFile(path.join(root, "packages", args.slug, guide), path.join(output, guide));
}

const exportsMap = {
  ".": `./${npm.entry || "index.mjs"}`,
  "./self-hosted": "./wasm-zoo.mjs",
  "./manifest.json": "./manifest.json",
  "./features.json": "./features.json",
  "./provenance.json": "./provenance.json",
  "./sbom.cdx.json": "./sbom.cdx.json"
};
for (const asset of assets) exportsMap[`./${asset.wasm}`] = `./${asset.wasm}`;
if (runtime.nodeEntry) {
  const browser = exportsMap["."];
  const node = "./" + runtime.nodeEntry;
  exportsMap["."] = { types: "./index.d.mts", browser, node, default: browser };
  exportsMap["./node"] = { types: "./index.d.mts", node };
}

const copied = [];
for (const rel of [...required, ...optional]) {
  const stat = await fs.stat(path.join(output, rel)).catch(() => null);
  if (stat?.isFile()) copied.push(rel);
}
const copiedDirs = [];
for (const rel of [...requiredDirs, ...optionalDirs]) {
  const stat = await fs.stat(path.join(output, rel)).catch(() => null);
  if (stat?.isDirectory()) copiedDirs.push(rel);
}
const files = [...new Set([
  npm.entry || "index.mjs",
  "wasm-zoo.mjs",
  ...overlays,
  ...copied,
  ...copiedDirs,
  ...(docs.guides ?? []),
  "LICENSE",
  "LICENSE.wasm-zoo.txt",
  "README.md"
])];
const sideEffects = [...new Set([`./${classicScript}`, ...assets.map((asset) => `./${asset.coreJs}`)])];

const npmPackage = {
  name: npm.package,
  version: npm.version,
  description: npm.description || `${pkg.name} ${sourceUpstreamVersion} compiled for ${runtime.nodeEntry ? "browser and Node.js" : "browser"} WebAssembly by WASM Zoo, with Consumer API v1 and bundled runtime assets.`,
  // Emscripten's classic .js factory exports CommonJS in Node. API entries are .mjs.
  type: runtime.nodeEntry ? "commonjs" : "module",
  ...(npm.types ? { types: "./index.d.mts" } : {}),
  exports: exportsMap,
  files,
  sideEffects,
  repository: { type: "git", url: "git+https://github.com/ttomohisa/wasm-zoo.git" },
  homepage: "https://ttomohisa.github.io/wasm-zoo/",
  bugs: { url: "https://github.com/ttomohisa/wasm-zoo/issues" },
  license: "SEE LICENSE IN LICENSE",
  keywords: ["wasm", "webassembly", "browser", "wasm-zoo", ...(Array.isArray(npm.keywords) ? npm.keywords : [])],
  ...(development ? { private: true } : { publishConfig: { access: "public", provenance: true } }),
  wasmZoo: {
    consumerApiVersion: 1,
    slug: args.slug,
    upstreamVersion: sourceUpstreamVersion,
    builderVersion: sourceBuilderVersion,
    npmVersion: npm.version,
    distributionOverlay: [classicScript, "wasm-zoo.mjs", npm.entry || "index.mjs", ...overlays],
    runtimeAssetMode: runtime.assetMode,
    profile,
    releaseTag: sourceReleaseTag,
    releaseAsset: sourceReleaseAsset,
    bundledAssets: true
  }
};
await fs.writeFile(path.join(output, "package.json"), `${JSON.stringify(npmPackage, null, 2)}\n`);
const origin = development ? "local build" : `${sourceReleaseTag}/${sourceReleaseAsset}`;
console.log(`[OK] prepared ${npm.package}@${npmPackage.version} from ${origin}`);
