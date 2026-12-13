# ESON

Strict JSON parse and stringify for ExtendScript ES3. Version 1.3.0. License GPL-3.0-or-later.

`parse` is a strict parser. It does not accept a prefix, file extension, checksum, or path as a reason to eval text. Trusted eval is only the named functions `parseTrusted`, `decodeSourceTrusted`, and `encodeSource`.

## Do not

- Do not call `parseTrusted` or `decodeSourceTrusted` on untrusted text. Those are raw eval.
- Do not enable the native gate unless you mean to. It is off by default and must not loosen the strict parser.
- Do not treat `encodeSource` as JSON. It can keep `undefined`, `NaN`, functions, dates, and sparse arrays.
- Probe and benchmark scripts are not part of the public API and should not be used in production code.

## Call these

- `parse(text)` for strict JSON.
- `stringify(value)` for JSON text.
- `stringifyFast(value)` for certified-inert data. It throws on a cycle.
- `capabilities()` for host fingerprints.
- `install()` to expose a JSON2 fallback.
- `enableNativeGate` / `disableNativeGate` only when you are deliberately using the native checker.

The runtime facade publishes `parse` and `stringify` on `ESON`. The full build also publishes the functions above.

## Limits

Nesting stops at 512 (`MAX_DEPTH`).

## Commands

```bash
npm run build
npm run build:accel
npm test
npm run typecheck
npm run fuzz
npm run json-suite
npm run live-verify
npm run native-build
```

`build:accel` accepts `--accel` and `--require-accel`.

## Formats

`parse` and `stringify` use strict JSON. `decodeSourceChecked` accepts a smaller source-literal subset: identifier or number keys, parentheses, `undefined`, `NaN`, `Infinity`, and JavaScript escapes. `encodeSource` emits a SpiderMonkey source literal, which is not JSON. The accelerator bundle uses an ESPACK manifest named `ESON.manifest.json`.

## Errors

- `parse` throws `SyntaxError: ESON.parse: invalid JSON text` when the strict pre-scan rejects the text.
- `decodeSourceChecked` throws `SyntaxError: ESON.decodeSourceChecked: unsafe or malformed source`.
- `stringifyFast` throws `TypeError: ESON.stringifyFast: converting circular structure to JSON` on a cycle, and `Error: ESON.stringifyFast: unsupported value at <path>` when `onUnsupported` is `throw`.
- The native checker returns `0` for valid text. `-1` is invalid structure, `-2` is a bad string, `-3` is a bad escape, `-4` is a bad number, `-5` is depth over 512, and `-7` is truncated input. A non-string argument is reported as `-999`. There is no `-6` code.
