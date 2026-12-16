import { putData } from "./data-property";
// Single-pass JSON/value parser with two modes.
//
// Strict  : RFC 8259 JSON only (quoted keys, JSON escapes, JSON numbers, no
//           parens, no undefined/NaN/Infinity). Used by ESON.parse().
// Lenient : SpiderMonkey source-literal subset - what toSource/uneval emit
//           for DATA (identifier and number keys, JS escapes incl. \x \v
//           octal, parens around object literals, undefined/NaN/Infinity,
//           JS decimal numbers). Still rejects function bodies, new, member
//           access, calls, regex literals, assignments, and any operator.
//           Used by ESON.decodeSourceChecked().
//
// Both modes validate and construct in one pass; no input is executed.
// Property writes preserve own-data semantics or fail on incapable hosts.
//
// The depth cap (512) protects the interpreter from pathological nesting.
export interface ParseResult {
  ok: boolean;
  value: any;
  error?: string;
}

export interface ParserOptions {
  lenient?: boolean;
}

function isDigit(c: number): boolean {
  return c >= 48 && c <= 57;
}

function isUpper(c: number): boolean {
  return c >= 65 && c <= 90;
}

function isLower(c: number): boolean {
  return c >= 97 && c <= 122;
}

function hexValue(c: number): number {
  if (c >= 48 && c <= 57) return c - 48;
  if (c >= 65 && c <= 70) return c - 55;
  if (c >= 97 && c <= 102) return c - 87;
  return -1;
}

function isOctDigit(c: number): boolean {
  return c >= 48 && c <= 55;
}

function isIdentChar(c: number): boolean {
  return isUpper(c) || isLower(c) || isDigit(c) || c === 95 || c === 36 || c > 127;
}

var INVALID_TOKEN: any = {};

export function parseValue(text: string, options?: ParserOptions): ParseResult {
  var lenient = !!(options && options.lenient);
  var n = text.length;
  var firstSpanSpecial = lenient ? /["\\\x00]/g : /["\\\x00-\x1f]/g;
  var pos = 0;
  var MAX_DEPTH = 512;
  var strictNumberPattern = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/g;

  function skipWs(): void {
    var c: number;
    while (pos < n) {
      c = text.charCodeAt(pos);
      if (c === 32 || c === 9 || c === 10 || c === 13) pos++;
      else return;
    }
  }

  function fail(msg: string): ParseResult {
    return { ok: false, value: undefined, error: msg };
  }

  // Distinct sentinel because undefined and NaN are valid checked-source
  // scalars. Only the document boundary allocates a ParseResult.
  var tokenError = '';
  function reject(msg: string): any {
    tokenError = msg;
    return INVALID_TOKEN;
  }

  function readString(scanFirst?: boolean): any {
    var i2 = pos + 1;
    var start = i2;
    var val: string[] | null = null;
    var c: number;
    var e: number;
    var k: number;
    var code: number;
    if (scanFirst) {
      firstSpanSpecial.lastIndex = i2;
      var firstSpanMatch = firstSpanSpecial.exec(text);
      if (!firstSpanMatch) return reject("unterminated string");
      i2 = firstSpanMatch.index;
    }
    while (i2 < n) {
      c = text.charCodeAt(i2);
      if (c === 34) {
        pos = i2 + 1;
        if (!val) return text.substring(start, i2);
        if (i2 > start) val[val.length] = text.substring(start, i2);
        return val.join('');
      }
      if (c === 92) {
        if (!val) val = [];
        if (i2 > start) val[val.length] = text.substring(start, i2);
        i2++;
        if (i2 >= n) return reject('unterminated escape');
        e = text.charCodeAt(i2);
        i2++;
        if (e === 34) val[val.length] = '"';
        else if (e === 92) val[val.length] = '\\';
        else if (e === 47) val[val.length] = '/';
        else if (e === 98) val[val.length] = '\b';
        else if (e === 102) val[val.length] = '\f';
        else if (e === 110) val[val.length] = '\n';
        else if (e === 114) val[val.length] = '\r';
        else if (e === 116) val[val.length] = '\t';
        else if (lenient && e === 118) val[val.length] = '\u000b';
        else if (lenient && e === 120) {
          if (i2 + 2 > n) return reject('short \\x escape');
          var h = hexValue(text.charCodeAt(i2));
          var l = hexValue(text.charCodeAt(i2 + 1));
          if (h < 0 || l < 0) return reject('bad \\x escape');
          val[val.length] = String.fromCharCode(h * 16 + l);
          i2 += 2;
        } else if (e === 117) {
          if (i2 + 4 > n) return reject('short \\u escape');
          code = 0;
          for (k = 0; k < 4; k++) {
            var nibble = hexValue(text.charCodeAt(i2 + k));
            if (nibble < 0) return reject('bad \\u escape');
            code = code * 16 + nibble;
          }
          val[val.length] = String.fromCharCode(code);
          i2 += 4;
        } else if (lenient && e >= 48 && e <= 55) {
          code = e - 48;
          // Legacy octal consumes three digits for 0..3, otherwise two.
          var limit = e <= 51 ? 2 : 1;
          for (k = 0; k < limit && i2 < n && isOctDigit(text.charCodeAt(i2)); k++) {
            code = code * 8 + (text.charCodeAt(i2) - 48);
            i2++;
          }
          val[val.length] = String.fromCharCode(code);
        } else {
          return reject('unexpected escape \\' + String.fromCharCode(e));
        }
        start = i2;
      } else if (!lenient && c < 32) {
        return reject('raw control char in string');
      } else {
        // charCodeAt, never charAt: ExtendScript's charAt() returns "" for
        // U+0000, silently dropping the character. Lenient mode accepts raw
        // control chars because SpiderMonkey's toSource emits them raw.
        if (c === 0) {
          if (!val) val = [];
          if (i2 > start) val[val.length] = text.substring(start, i2);
          val[val.length] = String.fromCharCode(c);
          start = i2 + 1;
        }
        i2++;
      }
    }
    return reject('unterminated string');
  }

  function readNumber(lenientMode: boolean): any {
    if (!lenientMode) {
      strictNumberPattern.lastIndex = pos;
      var match = strictNumberPattern.exec(text);
      if (!match || match.index !== pos) return reject("bad number start");
      var token = match[0];
      pos += token.length;
      if (token === "-0") return -0;
      return Number(token);
    }
    var start = pos;
    var negative = text.charCodeAt(pos) === 45;
    if (negative) pos++;
    if (pos >= n) return reject('truncated number');
    var c = text.charCodeAt(pos);
    var digits = 0;
    var integer = 0;
    var decimal = false;
    if (c === 48) {
      pos++;
      digits = 1;
      if (!lenientMode && isDigit(text.charCodeAt(pos))) return reject('leading zero');
      if (lenientMode) {
        while (pos < n) {
          c = text.charCodeAt(pos);
          if (!isDigit(c)) break;
          if (digits < 15) integer = integer * 10 + c - 48;
          digits++;
          pos++;
        }
      }
    } else if (isDigit(c)) {
      while (pos < n) {
        c = text.charCodeAt(pos);
        if (!isDigit(c)) break;
        if (digits < 15) integer = integer * 10 + c - 48;
        digits++;
        pos++;
      }
    } else if (lenientMode && c === 46) {
      // Legacy decimal .5 or -.5.
    } else {
      return reject('bad number start');
    }
    c = text.charCodeAt(pos);
    if (c === 46) {
      decimal = true;
      pos++;
      var fractionStart = pos;
      while (pos < n && isDigit(text.charCodeAt(pos))) pos++;
      if (pos === fractionStart) return reject('no digits after dot');
    }
    c = text.charCodeAt(pos);
    if (c === 101 || c === 69) {
      decimal = true;
      pos++;
      c = text.charCodeAt(pos);
      if (c === 43 || c === 45) pos++;
      var exponentStart = pos;
      while (pos < n && isDigit(text.charCodeAt(pos))) pos++;
      if (pos === exponentStart) return reject('no exponent digits');
    }
    // Every <=15 digit decimal integer and every intermediate accumulator
    // is exactly representable in IEEE-754 binary64. Preserve negative zero.
    // Decimal/exponent/long integer conversion uses the host rounding kernel.
    if (!decimal && digits <= 15) {
      return negative ? -integer : integer;
    }
    return Number(text.substring(start, pos));
  }

  function readIdentifierToken(): any {
    var i2 = pos;
    while (i2 < n && isIdentChar(text.charCodeAt(i2))) i2++;
    var tok = text.substring(pos, i2);
    pos = i2;
    if (!tok) return reject('empty identifier');
    return tok;
  }

  function readIdentifier(): any {
    if (!lenient) {
      if (text.substr(pos, 4) === "true") { pos += 4; return true; }
      if (text.substr(pos, 5) === "false") { pos += 5; return false; }
      if (text.substr(pos, 4) === "null") { pos += 4; return null; }
      return reject("unexpected literal");
    }
    var tok = readIdentifierToken();
    if (tok === INVALID_TOKEN) return tok;
    if (tok === 'true') return true;
    if (tok === 'false') return false;
    if (tok === 'null') return null;
    if (lenient && tok === 'undefined') return undefined;
    if (lenient && tok === 'NaN') return NaN;
    if (lenient && tok === 'Infinity') return Infinity;
    return reject('unexpected identifier "' + tok + '"');
  }

  function readScalar(): any {
    var c = text.charCodeAt(pos);
    if (c === 34) return readString(true);
    if (lenient && c === 45 && text.substr(pos, 9) === '-Infinity') {
      pos += 9;
      return -Infinity;
    }
    if (lenient && c === 46) return readNumber(true);
    if (c === 45 || isDigit(c)) return readNumber(lenient);
    return readIdentifier();
  }

  function readKey(): any {
    var c = text.charCodeAt(pos);
    if (c === 34) return readString();
    if (!lenient) return reject('object key must be a string');
    if (isDigit(c) || c === 45) {
      var num = readNumber(true);
      if (num === INVALID_TOKEN) return num;
      return String(num);
    }
    if (isLower(c) || isUpper(c) || c === 95 || c === 36) return readIdentifierToken();
    return reject('object key must be a string');
  }

  // Bounded pushdown automaton: 0 initial, 1 after comma, 2 awaiting child,
  // 3 after child. A close is valid only in phases 0 and 3.
  interface Frame {
    value: any;
    object: boolean;
    paren: boolean;
    phase: number;
    key: string;
  }
  var stack: Frame[] = [];
  var frame: Frame;
  var readNext = true;
  var complete = false;
  var value: any;
  var c: number;
  for (;;) {
    if (readNext) {
      skipWs();
      if (pos >= n) return fail('unexpected end');
      c = text.charCodeAt(pos);
      var paren = false;
      if (lenient && c === 40) {
        pos++;
        skipWs();
        if (text.charCodeAt(pos) !== 123) return fail('paren must wrap object literal');
        c = 123;
        paren = true;
      }
      if (c === 123 || c === 91) {
        if (stack.length >= MAX_DEPTH) return fail('nesting depth exceeded');
        var object = c === 123;
        stack[stack.length] = { value: object ? {} : [], object: object, paren: paren, phase: 0, key: '' };
        pos++;
      } else {
        value = readScalar();
        if (value === INVALID_TOKEN) return fail(tokenError);
        complete = true;
      }
      readNext = false;
    }
    if (complete) {
      if (stack.length === 0) {
        skipWs();
        if (pos !== n) return fail('trailing content at ' + pos);
        return { ok: true, value: value };
      }
      frame = stack[stack.length - 1];
      if (frame.object) {
        if (!putData(frame.value, frame.key, value)) return fail('property cannot be represented safely on this host');
      } else {
        var index = frame.value.length;
        if (index in frame.value) {
          if (!putData(frame.value, String(index), value)) return fail('array entry cannot be represented safely on this host');
        } else frame.value[index] = value;
      }
      frame.phase = 3;
      complete = false;
    }
    frame = stack[stack.length - 1];
    skipWs();
    if (pos >= n) return fail('unterminated container');
    c = text.charCodeAt(pos);
    var end = frame.object ? 125 : 93;
    if (c === end) {
      if (frame.phase !== 0 && frame.phase !== 3) return fail('trailing comma');
      pos++;
      if (frame.paren) {
        skipWs();
        if (text.charCodeAt(pos) !== 41) return fail('unclosed paren');
        pos++;
      }
      value = frame.value;
      stack.length--;
      complete = true;
      continue;
    }
    if (frame.phase === 3) {
      if (c !== 44) return fail('expected comma or closing delimiter');
      pos++;
      frame.phase = 1;
      continue;
    }
    if (frame.object) {
      var key = readKey();
      if (key === INVALID_TOKEN) return fail(tokenError);
      frame.key = key;
      skipWs();
      if (text.charCodeAt(pos) !== 58) return fail('expected colon');
      pos++;
    }
    frame.phase = 2;
    readNext = true;
  }
}
