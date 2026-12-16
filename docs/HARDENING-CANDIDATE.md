# ESON — hardening and target-engine optimization candidate

Historical audit of the development candidate; final qualification is recorded below. Source base: 41a22ac541dc8b44cec0a8bbe9d567f3f6537848. Do not substitute these results for prior released-version performance or claim certification of every Adobe host.

## Architecture
Strict parse and checked-source decode construct data without evaluating input. Explicit bounded parser and reviver stacks, fresh results, no mutable result/error cache; correct hexadecimal, integer, escape and property construction semantics; reject unrepresentable keys. Native gate is an opt-in rejection prefilter, not an execution authority or construction bypass. Private JSON2 serialization is reentrant, snapshots keys, detects cycles, and avoids duplicated getter reads. Inert throw mode has bounded segmented iteration.

## Target-engine experiments
Illustrator 31.0.1 (2027), Windows x64, actual ESTC artifacts loaded in private closures; nine alternating paired batches, three rotating documents, separate warmup, adaptive batch counts, $.hiresTimer and consumed outputs. Synthetic artwork shapes; no peak-memory measurements or production trace distribution. Ratios are paired medians; ranges are min/max of nine ratios, not confidence intervals.

| Workload (50 records) | First-span baseline us | First-span candidate us | Paired speedup | Ratio range |
|---|---:|---:|---:|---:|
| Numeric | 18961.7 | 19093.0 | 0.994 | 0.945–1.185 |
| Mixed | 18198.7 | 17244.0 | 1.029 | 0.926–1.270 |
| Long paths | 86275.0 | 17690.3 | 4.770 | 4.341–6.348 |
| Escaped | 40369.0 | 39902.3 | 1.041 | 0.911–1.206 |
| Multilingual | 30838.3 | 16926.0 | 1.777 | 1.634–2.078 |
| Pretty | 24402.3 | 23139.3 | 1.082 | 0.894–1.345 |

Iteration 1: native first-span search only for value strings; keys and escape decoder unchanged. Predicted 1.5–4x for long values, guardrail no material median regression on adjacent shapes. Result: ACCEPT. 695 live comparisons passed. Raw samples: audit-evidence/live-lexical-benchmark.json.

| Workload (50 records) | Numeric baseline us | Numeric candidate us | Paired speedup | Ratio range |
|---|---:|---:|---:|---:|
| Numeric | 19858.3 | 16063.0 | 1.222 | 1.128–1.423 |
| Mixed | 15805.7 | 15268.3 | 1.034 | 0.957–1.317 |
| Long paths | 19643.0 | 16742.3 | 1.315 | 0.740–1.703 |
| Escaped | 41151.3 | 38895.7 | 1.092 | 0.916–1.156 |
| Multilingual | 18127.7 | 16413.7 | 1.081 | 0.755–1.863 |
| Pretty | 22735.3 | 21525.7 | 1.056 | 0.932–1.452 |

Iteration 2: strict number token regex plus host conversion, retain checked-source scanner. Predicted 1.2–1.8x numeric workloads. Result: ACCEPT; 50,023 numeric cases and 739 live comparisons passed, including exact negative zero and numeric boundaries. Numeric gains consistent across nine pairs; other shapes noisier. Raw samples: audit-evidence/live-number-benchmark.json. Do not multiply speedups across different trials.

## Differential oracle correction
Chromium issue 521080746 / Node issue 66916 documents stateful wrong-key construction for escaped property names. Reproduced native-only canary on Node 24.21.0 and 26.11.1; Node 22.23.3 unaffected. Fixed corpus generation pins input, exact typed canonical SHA-256 signatures (including -0 and nonfinite number representations), and expected JSON projection on canary-clean Node 22. Cross-runtime replay compares ESON against these signatures and independently verifies serialized outputs using Node 22. tests/fuzz.mjs refuses the affected native oracle instead of silently ignoring divergences.

Before the latest numeric change, fixed corpus 100,000 cases per Node 22/24/26: 62,579 accepted each, zero ESON mismatches; independent verification of 187,737 output documents passed. Native oracle mismatches on Node 24/26 confirmed the reference defect. Additional final-candidate results are appended below.

## Reproduction
npm run verify (ESTC_PATH may point to the external toolchain bin/estc.mjs). tests/v8-oracle-canary.mjs. Use canary-clean Node for tests/fuzz.mjs and tests/fixed-corpus.mjs generate / verify-output; replay on any runtime. tests/build-lexical-experiment.mjs and tests/build-number-experiment.mjs were used to generate isolated artifact pairs before promotion; they intentionally require exact pre-change source anchors, restore original source after each build, and must not be rerun over already promoted source. tests/live-lexical-benchmark.mjs [numeric] consumes the saved artifact pairs.

References: https://issues.chromium.org/issues/521080746 ; https://github.com/nodejs/node/issues/66916 ; https://rapidjson.org/md_doc_internals.html ; https://lemire.me/en/publication/arxiv190208318/ ; https://v8.dev/blog/json-stringify .

## Remaining constraints
Native DLL rebuilt as a uniquely named x64 test artifact; target-host native binding and accelerated package certification are not claimed. Current tests do not establish an overall speedup versus the old eval-gated parser, nor all-host compatibility or peak-memory performance. Do not deploy to consumers until release gates are completed.

## Final combined candidate verification

Passed npm run verify (TypeScript, four ESTC artifacts, 630 core + 44 native-gate + 115840 hardening assertions, vendor verification, polyfill parity). JSONTestSuite: 95/95 accepted, 188/188 rejected, 35 implementation-dependent inputs without crashes. Node 22 fuzzer: 100000 cases with zero discrepancies. Fixed corpus replay on Node 22/24/26: 100000 inputs each, 62579 accepted each, zero ESON mismatches. Native JSON.parse itself disagreed on 0/3/5 cases respectively. Independent Node 22 validation of all 187737 emitted JSON documents: zero discrepancies. Runtime-vendor final size 17931 bytes, full vendor 40832 bytes. ESTC reports no compatibility shims; nonfatal legacy warnings remain.

Cumulative benchmark and final repeated live hardening were not dispatched: OXP heavy-process admission queue exhausted nine permits. Each accepted change was individually live-tested; do not represent a product of separate speedups as a direct cumulative benchmark. Native DLL ABI loading and accelerator packaging remain outstanding.

## Release candidate follow-up

Fresh GitHub clone passed npm ci and npm run verify. The runtime-only prelude omits the unreachable inert serializer and its descriptor probe. Runtime vendor 17931 -> 15400 bytes (14.1% smaller); standalone runtime 17825 -> 15294; full artifacts unchanged. 5014 runtime/full/vendor parity comparisons passed. Final in-engine hardening: 18/18. Four primary artifact checks: all passed, with prior ESON/JSON global references restored after each probe. Final direct benchmark: 739 comparisons passed.

| Workload | Hardened scalar baseline | Final candidate | Paired median speedup |
|---|---:|---:|---:|
| numeric | 18.83 ms | 14.23 ms | 1.323x |
| mixed | 17.80 ms | 13.96 ms | 1.290x |
| long | 88.39 ms | 15.03 ms | 6.127x |
| escaped | 48.51 ms | 42.19 ms | 1.035x |
| unicode | 32.22 ms | 15.13 ms | 2.147x |
| pretty | 25.89 ms | 24.27 ms | 1.107x |

Raw measurements: docs/benchmarks/live-final-benchmark.json (earlier two isolated trials are also preserved). Results compare to the hardened scalar baseline, not the old v1.3.0 eval-gated release. Native DLL/ESPACK validation and peak-memory certification remain outstanding. The GitHub prerelease ships only the four primary JSX/vendor builds and the Node ESM core/reference, not the optional native lane binaries.

## Stable release qualification

The native library rebuilt from the release source with pinned ESABI. Direct native, composed and minified composed artifacts passed 78-case enable certification and gate parity on all 293 readable UTF-8 corpus cases per artifact. The target engine cannot preserve NUL-bearing property names and therefore rejects the one valid NUL-key corpus case rather than silently truncate it. 25 malformed/non-UTF-8 corpus files were excluded from live string transport; Node-side full JSONTestSuite covers all 318 files. All seven JSX artifacts pass ESTC static ES3 syntax. The extracted ESONJson_v2.dll hash matched the rebuilt native binary. Initial native baseline used ESB64 1.3.0 and ESPACK 0.5.0. Final stable composition uses released ESB64 1.4.0 and the ESPACK v3 cache-isolation commit a7c16163fe1b0bb717356df2897bb1acf780bb5b; the native DLL is byte-identical to the extracted payload. See RELEASE-1.4.0.md for the stable qualification; earlier blockers above are historical.
