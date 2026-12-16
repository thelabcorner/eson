<div align="center">

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/readme-hero/hero-still.svg">
  <img src="assets/readme-hero/hero.svg" alt="ESON. Strict JSON for ExtendScript. A nested object is serialized as actual JSON and parsed into the same vector-object model. The right-hand artboard reconstructs the source group without changing its geometry." width="100%">
</picture>

Strict JSON for Adobe ExtendScript (ES3)

## ExtendScript Object Notation = E.S.O.N.

### The drop-in JSON library for Adobe Illustrator, InDesign, Photoshop & any ExtendScript host

[![JSON: RFC 8259 strict](https://img.shields.io/badge/JSON-RFC%208259%20strict-success)](https://www.rfc-editor.org/rfc/rfc8259)
[![JSONTestSuite](https://img.shields.io/badge/JSONTestSuite-95%2F95%20188%2F188%2035%2F35-purple)](https://github.com/nst/JSONTestSuite)
[![Differential: fixed corpus](https://img.shields.io/badge/differential-fixed%20corpus-purple)](docs/HARDENING-CANDIDATE.md)
[![Adobe: Creative Suite](https://img.shields.io/badge/Adobe%20-Creative%20Suite-red?logo=adobe&logoColor=white)](https://extendscript.docsforadobe.dev/)
[![Engine](https://img.shields.io/badge/ExtendScript-ES3-green)](#compatibility)

[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL%203.0--or--later-blue)](https://www.gnu.org/licenses/gpl-3.0.html)

</div>

---

## Part Of The Same Toolkit

> Production-grade infrastructure for Adobe ExtendScript.

<table>
<tr>
<td width="50%" valign="top">

### Runtime Primitives

**[ESON](https://github.com/thelabcorner/eson)**<br />
Strict RFC 8259 JSON for ExtendScript.

**[ESB64](https://github.com/thelabcorner/es-b64)**<br />
Base64 and UTF-8 utilities.

**[ESARR](https://github.com/thelabcorner/es-arr)**<br />
ES5+ Array compatibility methods.

**[ESSTR](https://github.com/thelabcorner/es-str)**<br />
String whitespace and trim methods.

**[ESCHARS](https://github.com/thelabcorner/es-chars)**<br />
Native bulk byte operations.

**[ESHTTP](https://github.com/thelabcorner/es-http)**<br />
HTTP transport for ExtendScript automation.

**[ESTIMER](https://github.com/thelabcorner/es-timer)**<br />
Microsecond timing for ExtendScript automation.

**[ESRAND](https://github.com/thelabcorner/es-rand)**<br />
Deterministic random streams and sampling for ExtendScript.

**[ESUUID](https://github.com/thelabcorner/es-uuid)**<br />
RFC 9562 UUID generation, parsing, and conversion for ExtendScript.

**[ESENV](https://github.com/thelabcorner/es-env)**<br />
Environment and capability detection for ExtendScript.

**[ESPATH](https://github.com/thelabcorner/es-path)**<br />
Deterministic Windows/POSIX path and RFC 8089 file-URI transformations.

**[ESFS](https://github.com/thelabcorner/es-fs)**<br />
Synchronous ExtendScript File/Folder I/O with explicit text, BINARY, and replacement semantics.

**[ESHASH](https://github.com/thelabcorner/es-hash)**<br />
CRC-32/ISO-HDLC and SHA-256 for byte strings and UTF-8 text.

**[ESLOG](https://github.com/thelabcorner/es-log)**<br />
Structured logging with bounded text and JSONL sinks.

</td>
<td width="50%" valign="top">

### Build & Integration Tools

**[ESPACK](https://github.com/thelabcorner/espack)**<br />
Self-extracting ExternalObject bundles.

**[ESMIN](https://github.com/thelabcorner/es-min)**<br />
Minification for shipped JSX bundles.

**[ESABI](https://github.com/thelabcorner/esabi)**<br />
Modern ExternalObject ABI declarations for native integrations.

**[VectorIPC](https://github.com/thelabcorner/vector-ipc)**<br />
Bounded local IPC for scripting hosts and native plug-ins.

**[ESTC](https://github.com/thelabcorner/estc)**<br />
TypeScript-to-ExtendScript build, compatibility, and live-parse tooling.

**[ESDB](https://github.com/thelabcorner/esdb)**<br />
Native state and durable storage for Adobe tooling.

**[COMTool](https://github.com/thelabcorner/COMTool)**<br />
Guarded COM, ExtendScript, plug-in, and debugger automation for Adobe desktop apps.

**[ESsemble](https://github.com/thelabcorner/essemble)**<br />
Typed framework, resolver, and composition layer for the ExtendScript toolkit.

</td>
</tr>
</table>

Also from the same team: **[ArcFit.dev](https://arcfit.dev)**, deterministic arc warp for Illustrator.

---

## ESON 1.4.0

> Stable release: [v1.4.0](https://github.com/thelabcorner/eson/releases/tag/v1.4.0). The native composition uses the independently verified ESB64 1.4.0 (accelerator v3) and the ESPACK 0.5.0 compatibility commit a7c1616.

ESON is a strict JSON parser and serializer for Adobe ExtendScript ES3. The default parser constructs data without evaluating input, rejects malformed grammar, and returns a fresh object graph on every call. The optional native prefilter cannot bypass the constructing parser.

## Why ESON?

ExtendScript hosts do not consistently supply a strict native JSON implementation. ESON rejects leading zeros, trailing decimal points, unquoted keys, trailing commas, raw control characters, executable source and extra top-level values. No heuristic directs untrusted text to eval.

## Installation

Download a published artifact from [GitHub Releases](https://github.com/thelabcorner/eson/releases), or build this release from source with the ESTC toolchain. Use the runtime vendor for ordinary JSON interchange, and the full facade for the additional source-codec APIs.

| Artifact | Purpose |
|---|---|
| `ESON-runtime.jsx` | Standalone parse and stringify |
| `vendor-eson-runtime.js` | Drop-in JSON installation |
| `ESON.jsx` | Full standalone facade |
| `vendor-eson.js` | Full facade with global JSON installation |
| `eson-core.esm.mjs` | Node-side core for testing |
| `ESON.accel.jsx` and native assets | Optional Windows x64 native prefilter and certified ESPACK composition |

## Quick start

```jsx
$.evalFile(new File('/path/to/ESON.jsx'));
var v = ESON.parse('{"a":[1,true,null,"x"]}');
var text = ESON.stringify(v, null, 2);
```

Vendor variants install ESON's `JSON.parse` and `JSON.stringify`. Standalone variants leave those functions alone. Use the checked-source decoder for data-only SpiderMonkey literals and the explicitly trusted methods only for source you trust.

## API reference

| Method | Contract |
|---|---|
| `parse(text, reviver?)` | Strict, bounded constructing parser; fresh values; optional postorder reviver |
| `stringify(value, replacer?, space?)` | JSON serialization, callbacks, indentation, cycle detection |
| `stringifyFast(value, options?)` | Default delegates once to strict stringify; `onUnsupported: "throw"` uses a bounded iterative serializer for caller-warranted inert data |
| `decodeSourceChecked(source)` | Data-only conservative source-literal subset; never evaluates input |
| `encodeSource(value)` | Host source generation, not JSON |
| `parseTrusted(source, reviver?)`, `decodeSourceTrusted(source)` | Explicit trusted-source evaluation only |
| `capabilities()` | Engine fingerprint and native gate status |
| `enableNativeGate(options?)`, `disableNativeGate()` | Optional ABI-checked rejection prefilter |
| `install(options?)`, `loadJson2Api`, `benchmark()` | Full-facade provisioning and diagnostics |

See [public API notes](docs/PUBLIC-SURFACE.md) and the [examples](examples/) for details.

## Architecture and security

The explicit-stack parser validates and constructs in one pass, with a depth cap of 512 containers. Context-sensitive first-span search accelerates value strings; native lexical recognition accelerates strict numbers. The checked-source numeric grammar remains separate. Unsafe or unrepresentable property names fail rather than silently change. Mutable parsed-result and exception caches were removed.

The private JSON2 serializer is reentrant, snapshots key membership, detects cycles, and handles boxed primitives. The default fast fallback avoids a speculative second traversal; inert throw mode uses segmented iterative output. On descriptor-less hosts callers must warrant inertness, since accessor detection is not universal.

The optional native prefilter requires ABI 2 and acceptance/rejection certification against a mandatory corpus. A native acceptance or unavailable verdict still runs the full JSX parser. Raw NUL and surrogate code units defer to JSX because the ExternalObject boundary cannot reliably carry them. Native acceleration is not assumed to improve successful parse throughput.

## Performance — actual Illustrator 2027 measurements

On Illustrator 31.0.1, nine alternating-order paired batches of three rotating synthetic documents established the following isolated improvements. Values are paired median ratios; workloads contain 50 records.

| Workload | First-span change | Numeric-token change (vs first-span) |
|---|---:|---:|
| Numeric geometry | 0.99× | 1.22× |
| Mixed artwork | 1.03× | 1.03× |
| Long vector paths | 4.77× | 1.32× |
| Escape-heavy | 1.04× | 1.09× |
| Multilingual | 1.78× | 1.08× |
| Pretty printed | 1.08× | 1.06× |

These are separate controlled experiments, not a direct cumulative speedup or a comparison against the old eval-gated release. The runtime vendor now measures 15,400 bytes (down from 17,931 bytes, a 14.1% reduction); the full vendor remains 40,832 bytes. Runtime-only builds exclude the inert serializer. Peak memory and further size reduction remain open.

Direct cumulative benchmark against the hardened scalar parser (Illustrator 31.0.1; 50 records, nine paired batches):

| Workload | Baseline | Final | Paired median speedup |
|---|---:|---:|---:|
| numeric | 18.83 ms | 14.23 ms | 1.323x |
| mixed | 17.80 ms | 13.96 ms | 1.290x |
| long | 88.39 ms | 15.03 ms | 6.127x |
| escaped | 48.51 ms | 42.19 ms | 1.035x |
| unicode | 32.22 ms | 15.13 ms | 2.147x |
| pretty | 25.89 ms | 24.27 ms | 1.107x |

The final full artifact passed 739 in-engine comparisons in this run. Raw results for all three experiments are in [docs/benchmarks](docs/benchmarks/). These benchmarks do not compare against the historical v1.3.0 eval-and-cache implementation.


## Validation

The audited source candidate passed 116,514 regression assertions; JSONTestSuite 95/95 must-accept and 188/188 must-reject, with 35 implementation-dependent cases without crashes; 100,000 standard differential inputs; and 300,000 fixed-corpus cross-runtime comparisons on Node 22/24/26. Independent verification of 187,737 serialized documents found no mismatches. The two optimization experiments passed 695 and 739 live comparisons.

Certain V8 versions exhibit stateful escaped-property-key corruption (Chromium 521080746 / Node 66916); the native oracle is canary-checked, and fixed-corpus replay uses independently generated reference signatures. See the [candidate audit](docs/HARDENING-CANDIDATE.md) for evidence and limitations.

## Development

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run verify
```

The build requires the adjacent `extendscript-toolchain` checkout or an explicit `ESTC_PATH` to its `bin/estc.mjs`. Use a canary-clean Node runtime for `npm run fuzz` (Node 22.23.3 was verified). `npm run fuzz:corpus` replays a corpus generated via `node tests/fixed-corpus.mjs generate 100000` under a verified oracle. Native builds require Windows x64, MSVC, and the pinned ESABI submodule (`git submodule update --init --recursive`). The full release gate requires the target Adobe engine, an explicit JSONTestSuite corpus (ESON_SUITE_DIR), a canary-clean Node runtime (ESON_FUZZ_NODE when needed), and native packaging dependencies. See the dependency propagation notes below.

## Compatibility and limitations

ES3 syntax is checked by ESTC. Illustrator 31.0.1 is the verified live target for the isolated experiments. Other Adobe hosts require independent validation. All four primary distributions, the standalone native DLL and both ESPACK distributions passed live Illustrator 31.0.1 tests. Each native path matched the JSX parser on 293 UTF-8-readable JSONTestSuite cases, with one documented NUL-bearing key limitation. Hosts without exact NUL-key representation reject those keys. Trusted source APIs are not appropriate for untrusted input. Legacy memo-hit and eval-gated timing claims do not apply to this release.

## Credits

Strict grammar: RFC 8259 and [JSONTestSuite](https://github.com/nst/JSONTestSuite). Serialization derives from Douglas Crockford's public-domain [JSON-js](https://github.com/douglascrockford/JSON-js). Optimization research: [simdjson](https://arxiv.org/abs/1902.08318), [RapidJSON](https://rapidjson.org/md_doc_internals.html), and [V8 serialization](https://v8.dev/blog/json-stringify).

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).

## Dependency propagation

The accelerated manifest composes ESB64 through ESPACK. Build inputs can be selected by ESPACK_ROOT, ESB64_ROOT, ESTC_PATH and ESON_MINIFY_ROOT. The strict build checks release-dependencies.json against actual source revisions and release assets. The build rejects a mismatch between the ESB64 package version, manifest library version, accelerator SHA-256 and actual DLL bytes, and writes ESON.dependencies.json with dependency provenance. Recompose and rerun the full release gate whenever ESB64 or ESPACK changes; publish a new immutable ESON patch release rather than replacing old asset bytes. Do not mix a new DLL with an old manifest. The JSX-only runtime has no ESB64/ESPACK dependency.
