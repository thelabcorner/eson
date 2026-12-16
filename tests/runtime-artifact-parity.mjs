// Verify runtime-only output and public surface against the full build.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,createContext,runInContext} from 'node:vm';
const dist=new URL('../dist/',import.meta.url);
const load=n=>{
 const source=readFileSync(new URL(n,dist),'utf8');
 const ctx=createContext({});
 runInContext(source,ctx,{filename:n});
 return {ctx,source,api:ctx.ESON};
};
const full=load('ESON.jsx'),runtime=load('ESON-runtime.jsx'),vendor=load('vendor-eson-runtime.js');
assert.equal(typeof full.api.stringifyFast,'function');
for(const x of [runtime,vendor]){
 assert.equal(typeof x.api.parse,'function');assert.equal(typeof x.api.stringify,'function');
 assert.equal(typeof x.api.stringifyFast,'undefined');
 assert.equal(typeof x.api.decodeSourceChecked,'undefined');
 assert.equal(typeof x.ctx.ESON_JSON2.stringifyInert,'undefined');
 assert.equal(x.source.includes('ESON.stringifyFast: unsupported value at'),false);
}
assert.equal(runInContext("JSON.parse",vendor.ctx),vendor.api.parse);
assert.equal(runInContext("JSON.stringify",vendor.ctx),vendor.api.stringify);
let count=0;
function compare(code){
 let expected=runInContext(code,full.ctx),actual=runInContext(code,runtime.ctx),v=runInContext(code,vendor.ctx);
 assert.equal(actual,expected,code);assert.equal(v,expected,code);count++;
}
for(const code of [
 'ESON.stringify({a:1,b:[2,true,null,"x"]})',
 'ESON.stringify({a:1,b:2},["b"])',
 'ESON.stringify({a:1,b:2},function(k,v){if(k==="a")ESON.stringify({x:1});return v===2?3:v;})',
 'ESON.stringify({a:[1,2]},null,2)',
 'ESON.stringify(new Number(7))',
 'ESON.stringify(new String("a"))',
 'ESON.stringify(new Boolean(false))',
 'ESON.stringify([undefined,NaN,Infinity])',
 'ESON.stringify(undefined)',
 'ESON.stringify({a:"\\u0000\\u2028\\u2029\\ud800"})',
 '(function(){var o={};o.self=o;try{ESON.stringify(o);return "bad"}catch(e){return e.name}})()',
 'ESON.stringify(ESON.parse("{\\"x\\":[1,2,3]}"))',
 '(function(){var a=ESON.parse("{\\"x\\":[]}");a.x.push(1);return ESON.parse("{\\"x\\":[]}").x.length})()',
 '(function(){var a=ESON.parse("[1,2,3]",function(k,v){if(k==="0")delete this[1];return v;});return ESON.stringify(a)})()'
])compare(code);
let state=0x12345678;
const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
function gen(depth){
 const k=Math.floor(rand()*7);
 if(k===0)return null;if(k===1)return rand()<.5;if(k===2)return (rand()-.5)*1e16;
 if(k===3||depth===0)return 'a"\\\u0000\u2028'+String.fromCharCode(rand()*65536);
 if(k===4)return Array.from({length:Math.floor(rand()*7)},()=>gen(depth-1));
 const o=Object.create(null);for(let i=0;i<4;i++)o[['__proto__','constructor','a\u0000b','k'+i][Math.floor(rand()*4)]]=gen(depth-1);return o;
}
for(let i=0;i<5000;i++){
 const input=JSON.stringify(gen(5));const expr=JSON.stringify(input);
 compare('ESON.stringify(ESON.parse('+expr+'))');
}
console.log('RUNTIME ARTIFACT PARITY: '+count+' comparisons passed; runtime bytes='+Buffer.byteLength(runtime.source)+'; vendor bytes='+Buffer.byteLength(vendor.source));
