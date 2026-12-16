import {pathToFileURL,fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
const estc=process.env.ESTC_PATH||fileURLToPath(new URL('../../extendscript-toolchain/bin/estc.mjs',import.meta.url));
const {createComToolRunner}=await import(pathToFileURL(join(dirname(estc),'../src/comtool-compat.mjs')).href);
const COM=createComToolRunner({leaseWaitMs:5000});
const path=fileURLToPath(new URL('../dist/ESON.jsx',import.meta.url)).replace(/\\/g,'/');
try{
const status=await COM.run(['status']);console.log('STATUS',JSON.stringify(status));if(!status.ok)process.exitCode=1;
else {
const source = [
'(function(){',
'var f=new File('+JSON.stringify(path)+'); f.encoding="UTF-8"; if(!f.open("r"))throw Error("cannot open bundle"); var text=f.read(); f.close();',
'var g=$.global,had=Object.prototype.hasOwnProperty.call(g,"ESON"),old=g.ESON;try{',
'var api=eval("(function(){"+text+"\\nreturn ESON;})()");',
'var checks=[]; function check(n,fn){try{checks.push([n,!!fn()]);}catch(e){checks.push([n,false,String(e)]);}}',
'function reject(s){try{api.parse(s);return false;}catch(e){return true;}}',
'check("basic",function(){return api.parse("{\\"a\\":[1,true,null,\\"x\\"]}").a[3]==="x";});',
'check("fresh",function(){var a=api.parse("{\\"x\\":[]}");a.x.push(1);return api.parse("{\\"x\\":[]}").x.length===0;});',
'check("hex",function(){return api.parse("\\"\\\\u0041\\\\u00e9\\"")==="A"+String.fromCharCode(233);});',
'check("invalid hex",function(){return reject("\\"\\\\u00ZZ\\"");});',
'check("raw NUL",function(){return reject("\\"a"+String.fromCharCode(0)+"b\\"");});',
'check("escaped NUL",function(){var a=api.parse("\\"a\\\\u0000b\\"");return a.length===3&&a.charCodeAt(1)===0;});',
'check("negative zero",function(){return 1/api.parse("-0")===-Infinity;});',
'check("large integer",function(){return api.parse("999999999999999")===999999999999999;});',
'check("numeric",function(){return api.parse("[-1.5e3,1e400,0.125]")[2]===0.125;});',
'check("trailing commas",function(){return reject("[1,]")&&reject("{\\"a\\":1,}");});',
'check("injection",function(){return reject("{\\"a\\":(1+2)}")&&reject("\\\\u0074rue");});',
'check("checked source",function(){var a=api.decodeSourceChecked("({a:[.5,-Infinity,undefined,NaN]})");return a.a[0]===0.5&&a.a[1]===-Infinity&&a.a.length===4;});',
'check("depth512",function(){var a="0";for(var i=0;i<512;i++)a="["+a+"]";return api.parse(a).length===1&&reject("["+a+"]");});',
'check("reviver mutation",function(){var n=0;var a=api.parse("[1,2,3]",function(k,v){if(k==="0")delete this[1];if(k==="1")n++;return v;});return n===1&&a.length===3;});',
'check("reentrancy",function(){return api.stringify({a:1,b:2},function(k,v){if(k==="a")api.stringify({x:1});return v===2?3:v;})===\'{"a":1,"b":3}\';});',
'check("stringify",function(){return api.stringify({x:[1,"a"]})===\'{"x":[1,"a"]}\';});',
'check("inert",function(){return api.stringifyFast({x:[1,"a"]},{onUnsupported:"throw"})===\'{"x":[1,"a"]}\';});',
'check("prototype collision",function(){try{var x=api.parse("{\\"__proto__\\":{\\"x\\":1}}");return Object.prototype.hasOwnProperty.call(x,"__proto__")&&x.x===undefined;}catch(e){return true;}});',
'return {version:app.version,checks:checks};}finally{if(had)g.ESON=old;else try{delete g.ESON;}catch(e){}}})()'
].join('\n');
const r=await COM.run(['eval','--code','return '+source],{timeoutMs:60000});console.log('LIVE',JSON.stringify(r));if(!r.ok||r.result.checks.some(x=>!x[1]))process.exitCode=1;
}
}finally{await COM.close()}
