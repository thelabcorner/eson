// Iterative postorder reviver. Snapshot object keys and array length before
// calling any children. Array indices are generated lazily rather than
// materializing a second array containing every index string.
import { putData } from './data-property';
var own = Object.prototype.hasOwnProperty;
var tag = Object.prototype.toString;

interface ReviverFrame {
  holder: any;
  key: string;
  value: any;
  keys: string[] | null;
  length: number;
  next: number;
}

function enter(holder: any, key: string): ReviverFrame {
  var value = holder[key];
  var keys: string[] | null = null;
  var length = 0;
  if (value && typeof value === 'object') {
    if (tag.call(value) === '[object Array]') {
      length = value.length;
    } else {
      keys = [];
      for (var k in value) if (own.call(value, k)) keys[keys.length] = k;
      length = keys.length;
    }
  }
  return { holder: holder, key: key, value: value, keys: keys, length: length, next: 0 };
}

export function walkReviver(holder: any, key: string, reviver: any): any {
  var stack: ReviverFrame[] = [enter(holder, key)];
  while (stack.length > 0) {
    var frame = stack[stack.length - 1];
    if (frame.next < frame.length) {
      var index = frame.next++;
      var child = frame.keys === null ? String(index) : frame.keys[index];
      // Revivers can introduce cycles or new deeply nested graphs. Bound
      // callback-induced traversal as well as original parser input.
      if (stack.length >= 514) throw new RangeError('ESON: reviver nesting depth exceeded');
      stack[stack.length] = enter(frame.value, child);
      continue;
    }
    var result = reviver.call(frame.holder, frame.key, frame.value);
    stack.length--;
    if (stack.length === 0) return result;
    if (result === undefined) {
      // A callback can freeze a sibling; an unsuccessful deletion is ignored.
      try { delete frame.holder[frame.key]; } catch (ignore) {}
    } else {
      // CreateDataProperty failure on a callback-modified holder is ignored,
      // as in InternalizeJSONProperty, rather than invoking a setter.
      putData(frame.holder, frame.key, result);
    }
  }
  return undefined;
}
