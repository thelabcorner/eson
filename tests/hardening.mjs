import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const bundle=await build({stdin:{contents:"export {parseJson,decodeCheckedSource} from './src/parse'; export {parseValue} from './src/parser'; export {loadJson2} from './src/json2'; export {stringifyFastJson} from './src/fast';",resolveDir:root,loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',logLevel:'error'});
const {parseJson,decodeCheckedSource,parseValue,loadJson2,stringifyFastJson}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const j=loadJson2(readFileSync(new URL('../vendor/json2.raw.js',import.meta.url),'utf8'));
let count=0;
const check=(f)=>{f();count++};
check(()=>{let a=parseJson('{"x":[]}');a.x.push(1);assert.deepEqual(parseJson('{"x":[]}'),{x:[]})});
check(()=>{const a=parseJson('{"__proto__":{"x":1},"constructor":2,"a\\u0000b":3,"__proto__":4}');assert.equal(Object.getPrototypeOf(a),Object.prototype);assert.equal(Object.hasOwn(a,'__proto__'),true);assert.equal(a.__proto__,4);assert.equal(a['a\0b'],3)});
check(()=>assert.throws(()=>parseJson('\\u0074rue'),SyntaxError));
check(()=>assert.throws(()=>parseJson('{"a":(1+2)}',undefined,null,()=>0),SyntaxError));
for(const d of [511,512,513]) check(()=>{const s='['.repeat(d)+'0'+']'.repeat(d);assert.equal(parseValue(s).ok,d<=512)});
check(()=>{let n=0;parseJson('['.repeat(512)+'0'+']'.repeat(512),function(k,v){n++;return v});assert.equal(n,513)});
for(const x of ['-0','-0.0','-0e100','1e400','-1e-400','9007199254740991','9007199254740993','999999999999999','4.9406564584124654e-324','2.2250738585072014e-308','1.7976931348623157e308'])check(()=>assert.ok(Object.is(parseJson(x),JSON.parse(x)),x));
for(let i=0;i<65536;i++)check(()=>assert.equal(parseJson('"\\u'+i.toString(16).padStart(4,'0')+'"'),String.fromCharCode(i)));
for(let i=0;i<256;i++)check(()=>assert.equal(decodeCheckedSource('"\\x'+i.toString(16).padStart(2,'0')+'"'),String.fromCharCode(i)));
for(const [s,v] of [['"\\400"',' 0'],['"\\377"','ÿ'],['"\\777"','?7'],['"\\000"','\0'],['.5',0.5],['-Infinity',-Infinity]])check(()=>assert.ok(Object.is(decodeCheckedSource(s),v)));
for(const s of ['[1,]','{,}','"\\u00ZZ"','[}','','true false','{"a":1} 2','[01]','01','1.','1e+'])check(()=>assert.throws(()=>parseJson(s),SyntaxError));
const cases=[
['[1,2,3]',function(k,v){if(k==='0')delete this[1];return v}],
['{"a":1,"b":2}',function(k,v){if(k==='a'){delete this.b;this.c=3}return v===undefined?4:v}],
['{"a":1,"b":2}',function(k,v){if(k==='a')Object.defineProperty(this,'b',{value:7,writable:false,configurable:false,enumerable:true});return typeof v==='number'?v*2:v}],
['{"__proto__":1,"a":2}',function(k,v){return typeof v==='number'?v*2:v}],
['[1,2]',function(k,v){if(k==='0')this.length=1;return v}]
];
for(const [s,fn] of cases)check(()=>{const a=[],b=[];const want=JSON.parse(s,function(k,v){a.push(k);return fn.call(this,k,v)});const got=parseJson(s,function(k,v){b.push(k);return fn.call(this,k,v)});assert.deepEqual(got,want);assert.deepEqual(a,b)});
check(()=>{let reads=0;const v={get x(){reads++;return 1}};assert.equal(stringifyFastJson(v,{},null,j),'{"x":1}');assert.equal(reads,1);assert.throws(()=>j.stringifyInert(v));assert.equal(reads,1)});
check(()=>{let reads=0;const v={get toJSON(){reads++;return ()=>9}};assert.equal(j.stringify(v),'9');assert.equal(reads,1)});
check(()=>{const v=()=>{};v.toJSON=()=>3;assert.equal(j.stringify(v),'3')});
check(()=>assert.equal(j.stringify({a:1,b:2},function(k,v){if(k==='a')j.stringify({x:1});return v===2?3:v}),'{"a":1,"b":3}'));
check(()=>{assert.throws(()=>j.stringify({a:1},()=>{throw Error('callback')}));assert.equal(j.stringify({a:2}),'{"a":2}')});
check(()=>{const o={a:1};assert.equal(j.stringifyInert([o,o]),'[{"a":1},{"a":1}]');o.self=o;assert.throws(()=>j.stringifyInert(o),TypeError)});
check(()=>{let v=0;for(let i=0;i<512;i++)v=[v];assert.equal(j.stringifyInert(v).length,1025);assert.throws(()=>j.stringifyInert([v]),RangeError)});
let seed=0xc0ffee;
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(let i=0;i<50000;i++)check(()=>{const n=1+Math.floor(rnd()*45);let s=(rnd()<.5?'-':'')+String(1+Math.floor(rnd()*9));for(let k=1;k<n;k++)s+=Math.floor(rnd()*10);if(i%3===0)s+='.'+Math.floor(rnd()*1e9);if(i%5===0)s+='e'+(rnd()<.5?'-':'+')+Math.floor(rnd()*450);assert.ok(Object.is(parseJson(s),JSON.parse(s)),s)});
console.log('HARDENING TESTS PASSED: '+count+' assertions');
