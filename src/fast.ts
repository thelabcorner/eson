// A speculative preflight followed by serialization reads getters twice.
// The default fallback path therefore goes straight to the semantic serializer.
// The explicit throw mode uses a single traversal with inert-value checks.
import { Json2Api, SourceKernel } from './types';

export function stringifyFastJson(
  value: any,
  options: any,
  kernel: SourceKernel,
  json2: Json2Api
): string | undefined {
  if (options && options.onUnsupported === 'throw') {
    if (typeof json2.stringifyInert !== 'function') {
      throw new Error('ESON.stringifyFast: installed backend does not support inert serialization');
    }
    return json2.stringifyInert(value);
  }
  return json2.stringify(value, undefined, undefined);
}
