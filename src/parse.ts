// Strict and checked source lanes construct data directly. Only the explicitly
// trusted API can evaluate code. A native verdict is a prefilter, never a
// substitute for the constructing parser or its depth and property checks.
import { parseValue } from './parser';
import { walkReviver } from './reviver';
import { Json2Api } from './types';
import { evalSourceImpl } from './eval-lane';

export function parseJson(text: any, reviver?: any, json2?: Json2Api | null, gate?: ((s: string) => number | undefined) | null): any {
  var raw = String(text);
  if (gate) {
    var verdict: number | undefined;
    try { verdict = gate(raw); } catch (ignore) { verdict = undefined; }
    if (verdict !== undefined && verdict !== 0) {
      throw new SyntaxError('ESON.parse: invalid JSON text');
    }
  }
  var r = parseValue(raw);
  if (!r.ok) throw new SyntaxError('ESON.parse: invalid JSON text (' + r.error + ')');
  return typeof reviver === 'function' ? walkReviver({ '': r.value }, '', reviver) : r.value;
}

export function decodeCheckedSource(source: any, reviver?: any): any {
  var r = parseValue(String(source), { lenient: true });
  if (!r.ok) throw new SyntaxError('ESON.decodeSourceChecked: unsafe or malformed source (' + r.error + ')');
  return typeof reviver === 'function' ? walkReviver({ '': r.value }, '', reviver) : r.value;
}

export function evalSource(source: any): any {
  return evalSourceImpl(source);
}
