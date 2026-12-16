# ESON 1.4.0 — stable

Data-only strict JSON construction, fresh parse results, iterative parser/reviver, safe key handling, reentrant serialization and a hardened optional native rejection prefilter.

## Performance (Illustrator 31.0.1)

Direct paired cumulative benchmark against the hardened scalar baseline, 50 records: long vector paths 6.13x; multilingual 2.15x; numeric geometry 1.32x; mixed artwork 1.29x; pretty 1.11x; escape-heavy 1.04x. These ratios are not a comparison against the historical v1.3.0 eval/cache implementation. The runtime vendor is 15,400 bytes, 14.1% smaller than the earlier hardened candidate.

## Qualification

- 116,514 core/native/hardening assertions; 5,014 runtime artifact parity comparisons.
- 100,000 differential fuzz inputs; prior fixed-corpus verification: 300,000 cross-runtime input replays and 187,737 independently verified serialized documents.
- Node-side JSONTestSuite: 95 must-accept, 188 must-reject, 35 implementation-dependent cases.
- Four primary artifacts and native/ESPACK unminified and minified artifacts verified in Illustrator 31.0.1. Native ABI 2 enable-time certification: 78 verdicts; 293 UTF-8-readable corpus cases per native path, zero gate-on/off divergences. 25 corpus cases with non-UTF-8 byte sequences were excluded from live string transport; the Node-side suite covers the full corpus.
- Host limitation: the single valid NUL-bearing property-name corpus case is rejected rather than silently truncated in the target ES3 engine. Other Adobe hosts and peak-memory performance are not certified.

## Dependency composition

Verified against released ESB64 1.4.0 (71e205be13b36da9109082bf0309f336c9bb3cd9), ESPACK 0.5.0 with the v3 cache isolation compatibility commit (a7c16163fe1b0bb717356df2897bb1acf780bb5b), and ESABI 3e99040c43cef573b477ad372b2a3a96c4d3a7d7. ESON.dependencies.json records exact input provenance and DLL digests. The native cache payload is ESONJson_v2.dll; the ESB64 accelerator is ESB64Native_v3.dll in a separate v3 cache directory. The historical v2 accelerator remains intact. The compatibility commit is pinned directly while upstream ESPACK release publication is pending. The native gate is optional and is not a guaranteed successful-parse speedup.

Upcoming ESB64/ESPACK updates must be composed and recertified as a coherent dependency pair, then published as a new ESON patch release. Never overwrite an existing release's manifest or DLL bytes. The JSX-only runtime is independent of both upstream libraries.

Use SHA256SUMS.txt to validate downloaded assets. Raw benchmark distributions and the native qualification report are retained under docs/benchmarks/.
