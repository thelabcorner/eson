// JSON property construction is a data operation, never a setter dispatch.
// Descriptor support is optional in ES3 hosts; fail safely when exact data
// property creation is impossible. Capture the built-ins once.
var own = Object.prototype.hasOwnProperty;
var objectCtor: any = Object;
var define: any = null;
if (typeof objectCtor.defineProperty === 'function') define = objectCtor.defineProperty;
var lookupSetter = (Object.prototype as any).__lookupSetter__;
var supportsNulKey = false;
var supportsDefine = false;
try {
  var probe: any = {};
  probe['a\u0000b'] = 1;
  supportsNulKey = own.call(probe, 'a\u0000b') && !own.call(probe, 'a');
} catch (ignore) {}
if (typeof define === 'function') {
  try {
    var target: any = {};
    define(target, '__proto__', { value: 17, writable: true, enumerable: true, configurable: true });
    supportsDefine = own.call(target, '__proto__') && target['__proto__'] === 17;
  } catch (ignore2) {}
}

export function putData(holder: any, key: string, value: any): boolean {
  if (!supportsNulKey && key.indexOf('\u0000') >= 0) return false;
  // Ordinary fresh keys need no descriptor allocation. Collisions can be
  // accessors or inherited properties, so use CreateDataProperty semantics.
  if (key in holder) {
    if (supportsDefine) {
      try {
        define(holder, key, { value: value, writable: true, enumerable: true, configurable: true });
        return true;
      } catch (ignore) {
        // Never fall back to assignment after a descriptor failure.
        return false;
      }
    }
    if (key === '__proto__' && !own.call(holder, key)) return false;
    if (typeof lookupSetter === 'function') {
      try {
        if (lookupSetter.call(holder, key)) return false;
      } catch (ignore2) { return false; }
    }
  }
  try {
    holder[key] = value;
    return own.call(holder, key);
  } catch (ignore3) { return false; }
}
