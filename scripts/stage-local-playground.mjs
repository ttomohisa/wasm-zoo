import fs from 'node:fs/promises';
import path from 'node:path';
import { loadPackages, readEnv, root } from './lib.mjs';

async function stageFfmpeg() {
  const env = await readEnv(path.join(root, 'builders', 'ffmpeg', 'versions.env'));
  const version = env.FFMPEG_REF.replace(/^n/, '');
  const profiles = ['browser-full', 'browser-full-gpl'];
  const required = ['ffmpeg-core.js', 'ffmpeg-core.wasm', 'manifest.json', 'features.json'];
  let staged = 0;
  for (const profile of profiles) {
    const source = path.join(root, 'builders', 'ffmpeg', 'dist', profile);
    const dest = path.join(root, 'site', 'assets', 'ffmpeg', version, profile);
    try { await fs.access(path.join(source, 'manifest.json')); } catch { console.log(`[skip] FFmpeg ${profile}: build it first for local Playground`); continue; }
    await fs.mkdir(dest, { recursive: true });
    for (const name of required) await fs.copyFile(path.join(source, name), path.join(dest, name));
    await fs.copyFile(path.join(root, 'builders', 'ffmpeg', 'runtime', 'browser-ffmpeg.js'), path.join(dest, 'browser-ffmpeg.js'));
    staged += 1;
    console.log(`[OK] staged FFmpeg ${profile}`);
  }
  return staged;
}

async function stageLibarchive() {
  const env = await readEnv(path.join(root, 'builders', 'libarchive', 'versions.env'));
  const version = env.LIBARCHIVE_REF.replace(/^v/, '');
  const profile = 'browser-full';
  const source = path.join(root, 'builders', 'libarchive', 'dist', profile);
  const dest = path.join(root, 'site', 'assets', 'libarchive', version, profile);
  try { await fs.access(path.join(source, 'manifest.json')); } catch { console.log('[skip] libarchive browser-full: build it first for local Playground'); return 0; }
  await fs.mkdir(dest, { recursive: true });
  const required = ['manifest.json', 'features.json'];
  for (const tool of ['bsdtar', 'bsdcpio', 'bsdcat', 'bsdunzip']) required.push(`${tool}-core.js`, `${tool}-core.wasm`);
  for (const name of required) await fs.copyFile(path.join(source, name), path.join(dest, name));
  await fs.copyFile(path.join(root, 'builders', 'libarchive', 'runtime', 'browser-libarchive.js'), path.join(dest, 'browser-libarchive.js'));
  console.log('[OK] staged libarchive browser-full');
  return 1;
}


async function stageImageMagick() {
  const env = await readEnv(path.join(root, 'builders', 'imagemagick', 'versions.env'));
  const version = env.IMAGEMAGICK_REF;
  const profile = 'browser-full';
  const source = path.join(root, 'builders', 'imagemagick', 'dist', profile);
  const dest = path.join(root, 'site', 'assets', 'imagemagick', version, profile);
  try { await fs.access(path.join(source, 'manifest.json')); } catch { console.log('[skip] ImageMagick browser-full: build it first for local Playground'); return 0; }
  await fs.mkdir(dest, { recursive: true });
  for (const name of ['magick-core.js', 'magick-core.wasm', 'manifest.json', 'features.json']) await fs.copyFile(path.join(source, name), path.join(dest, name));
  await fs.copyFile(path.join(root, 'builders', 'imagemagick', 'runtime', 'browser-imagemagick.js'), path.join(dest, 'browser-imagemagick.js'));
  console.log('[OK] staged ImageMagick browser-full');
  return 1;
}

async function stageLibvips() {
  const env = await readEnv(path.join(root, 'builders', 'libvips', 'versions.env'));
  const version = env.LIBVIPS_REF.replace(/^v/, '');
  let staged = 0;
  for (const profile of ['browser-core', 'browser-full']) {
    const source = path.join(root, 'builders', 'libvips', 'dist', profile);
    const dest = path.join(root, 'site', 'assets', 'libvips', version, profile);
    try { await fs.access(path.join(source, 'manifest.json')); } catch { console.log(`[skip] libvips ${profile}: build it first for local Playground`); continue; }
    await fs.mkdir(dest, { recursive: true });
    for (const name of ['vips.js', 'vips.wasm', 'vips.d.ts', 'manifest.json', 'features.json', 'versions.json']) {
      await fs.copyFile(path.join(source, name), path.join(dest, name));
    }
    await fs.copyFile(path.join(root, 'builders', 'libvips', 'runtime', 'browser-libvips.js'), path.join(dest, 'browser-libvips.js'));
    console.log(`[OK] staged libvips ${profile}`);
    staged += 1;
  }
  return staged;
}

async function stageGhostscript() {
  const env = await readEnv(path.join(root, 'builders', 'ghostscript', 'versions.env'));
  const version = env.GHOSTSCRIPT_VERSION;
  const profile = 'browser-full';
  const source = path.join(root, 'builders', 'ghostscript', 'dist', profile);
  const dest = path.join(root, 'site', 'assets', 'ghostscript', version, profile);
  try { await fs.access(path.join(source, 'manifest.json')); } catch { console.log('[skip] Ghostscript browser-full: build it first for local Playground'); return 0; }
  await fs.mkdir(dest, { recursive: true });
  for (const name of ['gs-core.js', 'gs-core.wasm', 'manifest.json', 'features.json']) {
    await fs.copyFile(path.join(source, name), path.join(dest, name));
  }
  await fs.copyFile(path.join(root, 'builders', 'ghostscript', 'runtime', 'browser-ghostscript.js'), path.join(dest, 'browser-ghostscript.js'));
  await fs.copyFile(path.join(root, 'builders', 'ghostscript', 'runtime', 'wasm-zoo.mjs'), path.join(dest, 'wasm-zoo.mjs'));
  console.log('[OK] staged Ghostscript browser-full');
  return 1;
}

async function stageJq() {
  const env = await readEnv(path.join(root, 'builders', 'jq', 'versions.env'));
  const version = env.JQ_REF.replace(/^jq-/, '');
  const profile = 'browser-full';
  const source = path.join(root, 'builders', 'jq', 'dist', profile);
  const dest = path.join(root, 'site', 'assets', 'jq', version, profile);
  try {
    await fs.access(path.join(source, 'manifest.json'));
  } catch {
    console.log('[skip] jq browser-full: build it first for local Playground');
    return 0;
  }
  await fs.mkdir(dest, { recursive: true });
  for (const name of ['jq-core.js', 'jq-core.wasm', 'manifest.json', 'features.json']) {
    await fs.copyFile(path.join(source, name), path.join(dest, name));
  }
  await fs.copyFile(path.join(root, 'builders', 'jq', 'runtime', 'browser-jq.js'), path.join(dest, 'browser-jq.js'));
  console.log('[OK] staged jq browser-full');
  return 1;
}

async function stageBrotli() {
  const env = await readEnv(path.join(root, 'builders', 'brotli', 'versions.env'));
  const version = env.BROTLI_VERSION;
  const profile = 'browser-full';
  const source = path.join(root, 'builders', 'brotli', 'dist', profile);
  const dest = path.join(root, 'site', 'assets', 'brotli', version, profile);
  let manifest;
  try {
    manifest = JSON.parse(await fs.readFile(path.join(source, 'manifest.json'), 'utf8'));
  } catch {
    console.log('[skip] Brotli browser-full: build it first for local Playground');
    return 0;
  }
  if (manifest.package !== 'brotli' ||
      manifest.profile !== profile ||
      manifest.upstream?.version !== version ||
      manifest.upstream?.commit !== env.BROTLI_COMMIT ||
      manifest.build?.builderVersion !== env.BUILDER_VERSION) {
    throw new Error('Refusing a stale Brotli local build: browser-full');
  }
  await fs.mkdir(dest, { recursive: true });
  for (const name of ['brotli-core.js', 'brotli-core.wasm', 'manifest.json', 'features.json']) {
    await fs.copyFile(path.join(source, name), path.join(dest, name));
  }
  await fs.copyFile(path.join(root, 'builders', 'brotli', 'runtime', 'browser-brotli.js'), path.join(dest, 'browser-brotli.js'));
  await fs.copyFile(path.join(root, 'builders', 'brotli', 'runtime', 'wasm-zoo.mjs'), path.join(dest, 'wasm-zoo.mjs'));
  console.log('[OK] staged Brotli browser-full');
  return 1;
}

async function stageQpdf() {
  const env = await readEnv(path.join(root, 'builders', 'qpdf', 'versions.env'));
  const version = env.QPDF_VERSION;
  const profile = 'browser-full';
  const source = path.join(root, 'builders', 'qpdf', 'dist', profile);
  const dest = path.join(root, 'site', 'assets', 'qpdf', version, profile);
  let manifest;
  try {
    manifest = JSON.parse(await fs.readFile(path.join(source, 'manifest.json'), 'utf8'));
  } catch {
    console.log('[skip] QPDF browser-full: build it first for local Playground');
    return 0;
  }
  if (manifest.package !== 'qpdf' ||
      manifest.profile !== profile ||
      manifest.upstream?.version !== version ||
      manifest.upstream?.commit !== env.QPDF_COMMIT ||
      manifest.build?.builderVersion !== env.BUILDER_VERSION) {
    throw new Error('Refusing a stale QPDF local build: browser-full');
  }
  await fs.mkdir(dest, { recursive: true });
  for (const name of ['qpdf-core.js', 'qpdf-core.wasm', 'manifest.json', 'features.json']) {
    await fs.copyFile(path.join(source, name), path.join(dest, name));
  }
  await fs.copyFile(path.join(root, 'builders', 'qpdf', 'runtime', 'browser-qpdf.js'), path.join(dest, 'browser-qpdf.js'));
  await fs.copyFile(path.join(root, 'builders', 'qpdf', 'runtime', 'wasm-zoo.mjs'), path.join(dest, 'wasm-zoo.mjs'));
  console.log('[OK] staged QPDF browser-full');
  return 1;
}

async function stageZstd() {
  const env=await readEnv(path.join(root,"builders/zstd/versions.env"));
  const version=env.ZSTD_REF.replace(/^v/,"");
  const profiles=["browser-core","browser-full"];
  for(const profile of profiles) {
    const source=path.join(root,"builders/zstd/dist",profile);
    let manifest;
    try { manifest=JSON.parse(await fs.readFile(path.join(source,"manifest.json"),"utf8")); }
    catch { console.log("[skip] Zstandard "+profile+": build both profiles first for local Playground");return 0; }
    if(manifest.profile!==profile||manifest.upstream?.commit!==env.ZSTD_COMMIT||
       manifest.upstream?.version!==version||manifest.build?.builderVersion!==env.BUILDER_VERSION)
      throw new Error("Refusing a stale Zstandard local build: "+profile);
  }
  for(const profile of profiles) {
    const src=path.join(root,"builders/zstd/dist",profile);
    const dest=path.join(root,"site/assets/zstd",version,profile);
    await fs.mkdir(dest,{recursive:true});
    const files=profile==="browser-core"
      ? ["zstd-core.js","zstd-core.wasm","browser-zstd.js","browser-zstd-worker.js","wasm-zoo.mjs"]
      : ["zstd-cli.js","zstd-cli.wasm","browser-zstd-cli.js","browser-zstd-cli-worker.js","wasm-zoo-cli.mjs"];
    for(const name of [...files,"manifest.json","features.json"]){
      await fs.copyFile(path.join(src,name),path.join(dest,name));
    }
    console.log("[OK] staged local Zstandard "+profile);
  }
  await fs.writeFile(path.join(root,"site/zstd-playground/release-status.json"),
    JSON.stringify({schemaVersion:1,state:"local-preview",tag:"zstd-v"+env.BUILDER_VERSION,
      upstreamCommit:env.ZSTD_COMMIT},null,2)+"\n");
  console.log("[OK] local-only preview status written; do not commit generated site assets or release status");
  return 2;
}

const localStagers = new Map([
  ['ffmpeg', stageFfmpeg],
  ['libarchive', stageLibarchive],
  ['imagemagick', stageImageMagick],
  ['libvips', stageLibvips],
  ['ghostscript', stageGhostscript],
  ['jq', stageJq],
  ['zstd', stageZstd],
  ['brotli', stageBrotli],
  ['qpdf', stageQpdf]
]);

const packages = await loadPackages();
const requiredSlugs = packages
  .filter((pkg) => pkg.status === 'available' && pkg.profiles?.some((profile) => profile.playground === true))
  .map((pkg) => pkg.slug);

for (const slug of requiredSlugs) {
  if (!localStagers.has(slug)) throw new Error(`Missing local Playground stager for available package: ${slug}`);
}

if (process.argv.includes('--check-registration')) {
  console.log(`[OK] local Playground stagers registered for ${requiredSlugs.length} available packages`);
} else {
  let staged = 0;
  for (const slug of requiredSlugs) staged += await localStagers.get(slug)();
  if (!staged) console.log('[info] No local release cores staged; the catalog can still be previewed.');
}
