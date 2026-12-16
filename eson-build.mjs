#!/usr/bin/env node
// ESON build: bundles the TypeScript core into
//   dist/ESON.jsx            - bannerless IIFE (COM-eval / $.evalFile safe),
//                              defines var ESON (the facade); the private
//                              ESON_JSON2 backend is the ESTC prelude
//   dist/vendor-eson.js      - production drop-in: the same bundle plus the
//                              json2-compatible global-JSON install footer
//   dist/ESON-runtime.jsx    - tree-shaken parse+stringify runtime bundle
//                              (no install footer)
//   dist/vendor-eson-runtime.js - the runtime bundle + install footer
//   dist/json2-reference.jsx - full raw json2 (probe differential reference)
//   dist/eson-core.esm.mjs   - ESM bundle of the core for Node test harnesses
//
// ExtendScript emission is owned by the shared ESTC toolchain
// (../extendscript-toolchain): esbuild bundling, bundle-local compatibility
// transforms, ES3 normalization/re-emission, strict-directive strip and the
// final grammar gate. Do NOT reintroduce project-local parser/runtime shims
// or persistent built-in mutations here - ESON must never patch host globals
// beyond its documented vendor install contract.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, delimiter } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildJson2Reference } from './tooling/json2-prelude.mjs';

var ROOT = dirname(fileURLToPath(import.meta.url));
var DIST = join(ROOT, 'dist');
var ENTRY = join(ROOT, 'src', 'index.ts');
var ESTC = process.env.ESTC_PATH || join(ROOT, '..', 'extendscript-toolchain', 'bin', 'estc.mjs');
var REQUIRE_ACCEL = process.argv.includes('--require-accel');

function findEsbuild() {
  if (process.env.ESBUILD_PATH && existsSync(process.env.ESBUILD_PATH)) return process.env.ESBUILD_PATH;
  var direct = join(ROOT, 'node_modules', 'esbuild', 'bin', 'esbuild');
  if (existsSync(direct)) return direct;
  var cacheDirs = [
    join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx'),
    join(process.env.USERPROFILE || '', 'AppData', 'Local', 'npm-cache', '_npx')
  ];
  for (var i = 0; i < cacheDirs.length; i++) {
    try {
      var entries = readdirSync(cacheDirs[i]);
      for (var j = 0; j < entries.length; j++) {
        var p = join(cacheDirs[i], entries[j], 'node_modules', 'esbuild', 'bin', 'esbuild');
        if (existsSync(p)) return p;
      }
    } catch (ignore) {}
  }
  return 'npx esbuild';
}

function esmBuild(entry, outfile) {
  execFileSync(process.execPath, [
    findEsbuild(), entry, '--bundle', '--outfile=' + outfile,
    '--format=esm', '--platform=node', '--target=es2019',
    '--log-level=warning'
  ], { stdio: 'inherit' });
}

function estcBuild(config) {
  execFileSync(process.execPath, [ESTC, 'build', '--config', config], {
    cwd: ROOT,
    stdio: 'inherit'
  });
}

function assertNoDescriptorBackedModuleHelpers(file) {
  var text = readFileSync(file, 'utf8');
  var forbidden = [
    '__toCommonJS',
    '__copyProps',
    '__export',
    'ESTC: Object.defineProperty is required by the generated esbuild module helper',
    'ESTC: Object.getOwnPropertyDescriptor is required by the generated esbuild module helper',
    'ESTC: Object.getOwnPropertyNames is required by the generated esbuild module helper'
  ];
  var found = forbidden.filter(function (needle) {
    return text.indexOf(needle) !== -1;
  });
  if (found.length) {
    throw new Error(
      'eson-build: ExtendScript artifact still depends on descriptor-backed ' +
      'esbuild module helpers: ' + file + ' (' + found.join(', ') + ')'
    );
  }
}

if (!existsSync(ESTC)) {
  throw new Error('eson-build: shared ExtendScript toolchain not found at ' + ESTC);
}

mkdirSync(DIST, { recursive: true });

// 1. ESM core bundle (Node harnesses import this).
esmBuild(ENTRY, join(DIST, 'eson-core.esm.mjs'));

// 2. Canonical ExtendScript artifacts, emitted through ESTC. The toolchain
//    localizes esbuild's ES5 helpers bundle-locally (no Object/Function
//    prototype patches), rewrites ES3 reserved dot-properties, strips
//    generated strict directives and runs the conservative ES3 grammar gate.
estcBuild('./extendscript.estc.config.mjs');
estcBuild('./extendscript.vendor.estc.config.mjs');
estcBuild('./extendscript.runtime.estc.config.mjs');
estcBuild('./extendscript.runtime-vendor.estc.config.mjs');

// ExtendScript does not provide the ES5 descriptor APIs used by esbuild's
// module-export helpers. The distribution entries are intentionally
// side-effect-only, so these helpers must never reappear in the four standard
// artifacts.
[
  'ESON.jsx',
  'vendor-eson.js',
  'ESON-runtime.jsx',
  'vendor-eson-runtime.js'
].forEach(function (name) {
  assertNoDescriptorBackedModuleHelpers(join(DIST, name));
});

// The Illustrator COM tool consumes ESON under historical json2 vendor
// filenames, but cross-repo vendoring is intentionally NOT an ordinary build
// side effect. Run `node eson-vendor-sync.mjs` explicitly after validation;
// its --check mode enforces byte identity for both core and accel artifacts.

// 3. Reference artifact: the FULL raw json2 standalone (var JSON2) for the
//    probes' json2-parse differential lanes. Not a release artifact and not
//    ESTC-normalized - its value is being the unmodified reference.
writeFileSync(join(DIST, 'json2-reference.jsx'), buildJson2Reference(ROOT));

// 4. Accelerated self-extracting bundle (ESON.accel.jsx): espack "1 + n" -
//    ESONJson.dll is the payload, the shared esb64 accelerator is embedded
//    automatically; the native gate enables on the espack-provided lib.
//    Requires: ../espack (espack-build.mjs), native/build/ESONJson.dll and
//    the current ESTC-built esb64 runtime (../esb64/dist/vendor-esb64-runtime.js).
//    Skips silently when the inputs are absent (unless --require-accel).
var ACCELERATOR = [
  '',
  '(function () {',
  '  // ESON espack adapter: ESPAK.load() materializes ESONJson.dll (natively,',
  '  // via the shared accelerator), then the ExternalObject parse gate enables',
  '  // on the espack-provided lib. Auto-enables on eval; ESON.useEspack() is',
  '  // the opt-in form (idempotent). ESON.espack holds the outcome.',
  '  if (typeof ESPAK !== "object" || !ESPAK || typeof ESPAK.load !== "function") return;',
  '  if (typeof ESON !== "object" || !ESON || typeof ESON.enableNativeGate !== "function") return;',
  '  var cached = null;',
  '  function useEspack() {',
  '    // Lane C (merge architecture v1): load by NAME, never load(0) - the',
  '    // merged bundle carries multiple payloads and index 0 is not ESONJson.',
  '    var l = ESPAK.load("ESONJson");',
  '    if (!l.ok || l.mode !== "native" || !l.lib) {',
  '      cached = { ok: false, reason: (l && l.error) || "ESPAK load failed" };',
  '      return cached;',
  '    }',
  '    var caps = ESON.enableNativeGate({ lib: l.lib, dllPath: l.path, owned: false });',
  '    cached = { ok: caps["native"] && caps["native"].enabled === true, caps: caps["native"], path: l.path };',
  '    return cached;',
  '  }',
  '  ESON.useEspack = useEspack;',
  '  ESON.espack = useEspack();',
  '  var g = null;',
  '  try { if (typeof $ !== "undefined" && $.global) { g = $.global; } } catch (e1) {}',
  '  if (g) {',
  '    g.ESON = ESON;',
  '    g.ESPAK = ESPAK;',
  '    // ESON vendor semantics: JSON = ESON. This also satisfies the COM',
  '    // tool\'s ESON share-check (JSON.parse === ESON.parse), so the facade',
  '    // stays stable on $.global instead of being replaced by the tool\'s',
  '    // slim runtime vendor on the next eval.',
  '    if (typeof g.JSON === "undefined" || g.JSON === null) { g.JSON = {}; }',
  '    g.JSON.parse = ESON.parse;',
  '    g.JSON.stringify = ESON.stringify;',
  '  }',
  '}());',
  ''
].join('\n');

function gitHead() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch (ignore) {
    return '';
  }
}

function accelSkip(reason) {
  if (REQUIRE_ACCEL) {
    throw new Error('eson-build: --require-accel set but accel cannot build: ' + reason);
  }
  console.log('[eson-build] accel skipped: ' + reason);
}

async function buildAccel() {
  var espackRoot = resolve(process.env.ESPACK_ROOT || join(ROOT, '..', 'espack'));
  var esb64Root = resolve(process.env.ESB64_ROOT || join(ROOT, '..', 'esb64'));
  var espackBuild = join(espackRoot, 'espack-build.mjs');
  var dll = resolve(process.env.ESON_NATIVE_DLL || join(ROOT, 'native', 'build', 'ESONJson.dll'));
  // Explicitly pin the CURRENT ESTC-built esb64 runtime and the CURRENT
  // ESB64Native accelerator. espack's vendored snapshots (espack/vendor/*)
  // have carried pre-migration shims and stale DLL bytes, and the ESPAK
  // merge contract is byte-exact (manifest vs bundle) - neither may
  // re-enter this composite.
  var esb64Runtime = process.env.ESB64_RUNTIME_PATH || join(esb64Root, 'dist', 'vendor-esb64-runtime.js');
  var accelDll = process.env.ESB64_ACCEL_PATH || join(esb64Root, 'native', 'bin', 'ESB64Native.dll');
  var esb64Manifest = join(esb64Root, 'dist', 'ESB64.manifest.json');
  if (!existsSync(espackBuild)) {
    return accelSkip('espack repo not found at ' + join(ROOT, '..', 'espack'));
  }
  if (!existsSync(dll)) {
    return accelSkip(dll + ' missing (run npm run native-build)');
  }
  if (!existsSync(esb64Runtime)) {
    return accelSkip('ESTC-built esb64 runtime not found at ' + esb64Runtime +
      ' (build ../esb64 first, or set ESB64_RUNTIME_PATH)');
  }
  if (!existsSync(accelDll)) {
    return accelSkip('ESB64 accelerator not found at ' + accelDll +
      ' (build ../esb64 first, or set ESB64_ACCEL_PATH)');
  }
  if (!existsSync(esb64Manifest)) {
    return accelSkip('ESB64 v2 composition manifest not found at ' + esb64Manifest +
      ' (run ../esb64 npm run build:accel first)');
  }
  var facadeText = readFileSync(join(DIST, 'ESON.jsx'), 'utf8');
  var facadeOut = facadeText + '\n' + ACCELERATOR +
    '// ESON.facade.jsx - loader-free facade + espack adapter (composer appends to a merged bundle; requires ESPAK on $.global)\n';
  writeFileSync(join(DIST, 'ESON.facade.jsx'), facadeOut);
  var packageInfo = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  var esb64Package = JSON.parse(readFileSync(join(esb64Root, 'package.json'), 'utf8'));
  // Use the same ESTC checker and ESB64 runtime for every nested packager.
  if (!process.env.ESTC_ROOT) process.env.ESTC_ROOT = dirname(dirname(ESTC));
  if (!process.env.ESB64_RUNTIME_PATH) process.env.ESB64_RUNTIME_PATH = esb64Runtime;
  var espackBuildApi = await import(pathToFileURL(espackBuild).href);
  var espackMergeApi = await import(pathToFileURL(join(espackRoot, 'espack-merge.mjs')).href);
  var espackLibraries = await import(pathToFileURL(join(espackRoot, 'espack-libraries.mjs')).href);
  var payloadBytes = readFileSync(dll);
  var accelBytes = readFileSync(accelDll);
  var dependency = JSON.parse(readFileSync(esb64Manifest, 'utf8'));
  var hash = function (bytes) { return createHash('sha256').update(bytes).digest('hex'); };
  var esb64Library = (dependency.libraries || []).filter(function (lib) { return lib.id === 'esb64'; });
  if (dependency.version !== 2 || esb64Library.length !== 1 || esb64Library[0].version !== esb64Package.version || !dependency.accel || dependency.accel.sha256 !== hash(accelBytes) || !Buffer.from(dependency.accel.b64, 'base64').equals(accelBytes)) throw new Error('eson-build: ESB64 package, manifest and DLL are not a coherent release');
  if (dependency.accel.name !== 'ESB64Native' || !/^[1-9][0-9]*$/.test(String(dependency.accel.version)) || dependency.accel.fileName !== 'ESB64Native_v' + dependency.accel.version + '.dll') throw new Error('eson-build: invalid accelerator identity');
  var espackPackage = JSON.parse(readFileSync(join(espackRoot, 'package.json'), 'utf8'));
  function revision(root) { try { return execFileSync('git', ['rev-parse', 'HEAD'], {cwd:root,encoding:'utf8'}).trim(); } catch (e) { return null; } }
  var provenance = { esb64: esb64Package.version, esb64Revision: revision(esb64Root), esb64ManifestSHA256: hash(readFileSync(esb64Manifest)), esb64RuntimeSHA256: hash(readFileSync(esb64Runtime)), esb64DLLSHA256: hash(accelBytes), esb64AcceleratorVersion: dependency.accel.version, esb64AcceleratorFilename: dependency.accel.fileName, espack: espackPackage.version, espackRevision: revision(espackRoot), esonDLLSHA256: hash(payloadBytes) };
  if (REQUIRE_ACCEL) {
    var locked = JSON.parse(readFileSync(join(ROOT, 'release-dependencies.json'), 'utf8'));
    Object.keys(locked).forEach(function (key) { if (provenance[key] !== locked[key]) throw new Error('eson-build: release dependency lock mismatch: ' + key); });
  }
  writeFileSync(join(DIST, 'ESON.dependencies.json'), JSON.stringify(provenance, null, 2) + '\n');
  if (esb64Library[0].provenance && esb64Library[0].provenance.commit && provenance.esb64Revision !== esb64Library[0].provenance.commit) throw new Error('eson-build: ESB64 checkout differs from manifest provenance');
  var library = espackLibraries.libraryFromFile({
    id: 'eson',
    version: packageInfo.version,
    global: 'ESON',
    path: join(DIST, 'ESON.facade.jsx'),
    requires: [{ id: 'esb64', range: '^' + esb64Package.version }],
    contract: [
      { name: 'parse', type: 'function' },
      { name: 'stringify', type: 'function' },
      { name: 'capabilities', type: 'function' }
    ],
    provenance: {
      package: packageInfo.name,
      repository: packageInfo.repository && packageInfo.repository.url,
      commit: gitHead(),
      artifact: 'dist/ESON.facade.jsx'
    }
  });
  var ownManifest = espackBuildApi.makeManifest({
    bundleName: 'eson',
    cacheDir: '',
    payloads: [{
      name: 'ESONJson',
      version: '2',
      len: payloadBytes.length,
      b64: payloadBytes.toString('base64'),
      fileName: 'ESONJson_v2.dll'
    }],
    accel: {
      name: dependency.accel.name,
      version: dependency.accel.version,
      len: accelBytes.length,
      b64: accelBytes.toString('base64'),
      fileName: dependency.accel.fileName
    },
    libraries: [library],
    entries: [{ id: 'eson', range: '=' + packageInfo.version }],
    capabilities: [{
      id: 'eson.native',
      provider: 'eson',
      mode: 'optional',
      payloads: ['ESONJson'],
      accel: null
    }]
  });
  var composed = espackMergeApi.merge({
    manifests: [esb64Manifest, ownManifest],
    out: join(DIST, 'ESON.accel.jsx'),
    manifestOut: join(DIST, 'ESON.manifest.json'),
    name: 'eson',
    entries: [{ id: 'eson', range: '=' + packageInfo.version }],
    deferB64: true
  });
  var accelOut = composed.text +
    '// ESON.accel.jsx - ESPACK v2 flattened ESB64 -> ESON composition with one loader/control plane\n';
  writeFileSync(join(DIST, 'ESON.accel.jsx'), accelOut);
  console.log('[eson-build] wrote ' + join(DIST, 'ESON.accel.jsx') + ' (' + accelOut.length + ' bytes)');
  minifyAccel(accelOut);
}

// Minify the accelerated bundle via the adobe-extendscript-minification
// skill's conservative pipeline (UglifyJS + switch repair + directive
// restore + node --check). The espack banner (leading block comment) is
// extracted BEFORE minification and restored after - the conservative
// config strips comments, and the banner identifies the generated artifact.
function minifyAccel(accelOut) {
  var skillDir = resolve(process.env.ESON_MINIFY_ROOT || join(ROOT, '..', 'agent-skills', 'adobe-extendscript-minification'));
  var minifyScript = join(skillDir, 'scripts', 'minify-jsx.py');
  var minifyConfig = join(skillDir, 'configs', 'conservative.json');
  if (!existsSync(minifyScript) || !existsSync(minifyConfig)) {
    if (REQUIRE_ACCEL) {
      throw new Error('eson-build: --require-accel set but minification skill not found at ' + skillDir);
    }
    console.log('[eson-build] accel minify skipped: minification skill not found at ' + skillDir);
    return;
  }
  var m = accelOut.match(/^\/\*[\s\S]*?\*\//);
  var banner = m ? m[0] : '';
  var body = m ? accelOut.substring(m[0].length) : accelOut;
  var bodyPath = join(DIST, '.eson-accel-bundle.body.jsx');
  var minPath = join(DIST, '.eson-accel-bundle.min.jsx');
  writeFileSync(bodyPath, body, 'utf8');
  execFileSync('python', [minifyScript, '--in', bodyPath, '--config', minifyConfig,
    '--out', minPath], { stdio: 'inherit', env: {...process.env, PATH: dirname(process.execPath) + delimiter + (process.env.PATH || '')} });
  var minBody = readFileSync(minPath, 'utf8');
  var minOut = (banner ? banner + '\n' : '') + minBody;
  var minFinal = join(DIST, 'ESON.accel.min.jsx');
  writeFileSync(minFinal, minOut, 'utf8');
  console.log('[eson-build] wrote ' + minFinal + ' (' + minOut.length + ' bytes, banner preserved)');
}

if (process.argv.includes('--accel')) {
  await buildAccel();
}

console.log('[eson-build] wrote ' + join(DIST, 'ESON.jsx') + ', ' + join(DIST, 'vendor-eson.js') + ', ' +
  join(DIST, 'vendor-eson-runtime.js') + ', ' + join(DIST, 'ESON-runtime.jsx') + ' and ' +
  join(DIST, 'eson-core.esm.mjs') + ' via ESTC');
