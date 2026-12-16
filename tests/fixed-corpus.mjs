// Fixed-corpus differential tests. Reference generation and output validation
// must use a canary-clean Node runtime, not an affected JSON.parse oracle.
import {build,transform} from 'esbuild';
import {readFileSync,createReadStream,createWriteStream,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const project=fileURLToPath(new URL('../',import.meta.url));
const mode=process.argv[2]||'generate', count=Number(process.argv[3]||100000);
const folder=new URL('../audit-evidence/',import.meta.url);mkdirSync(folder,{recursive:true});
const corpus=new URL('fixed-corpus.ndjson',folder);
const outputs=new URL('outputs-'+(process.argv[4]||process.version)+'.ndjson',folder);
function assertOracle(){
  const canary='{"\\r":1,"\\f":2}',trigger='{"\\r":3,"\\\\":4}';
  JSON.parse(canary);JSON.parse(trigger);
  if(Object.keys(JSON.parse(canary))[1]!=='\f')throw Error('Affected JSON.parse oracle: Chromium 521080746');
}
function canonical(v,project=false){
  if(v===null)return ['null'];
  if(typeof v==='number'){
    if(project&&!Number.isFinite(v))return ['null'];
    return ['n',Object.is(v,-0)&&!project?'-0':String(v)];
  }
  if(typeof v==='boolean')return ['b',v];
  if(typeof v==='string')return ['s',v];
  if(Array.isArray(v))return ['a',v.map(x=>canonical(x,project))];
  if(typeof v==='object')return ['o',Object.keys(v).sort().map(k=>[k,canonical(v[k],project)])];
  throw Error('Unexpected value '+typeof v);
}
const signature=(v,project=false)=>createHash('sha256').update(JSON.stringify(canonical(v,project))).digest('hex');
async function append(stream,value){if(!stream.write(JSON.stringify(value).replace(/[\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16))+'\n'))await once(stream,'drain')}
async function finish(stream){stream.end();await once(stream,'finish')}
if(mode==='generate'){
  assertOracle();
  let src=readFileSync(new URL('./fuzz-entry.ts',import.meta.url),'utf8');
  src=src.slice(src.indexOf('var cfg:'),src.indexOf('function maxBracketDepth'));
  src='declare var ESON_FUZZ_CFG:any;\n'+src+'\nexport function generate(){var r=rand();if(r<0.45)return genValidDoc(int(0,6));if(r<0.7)return mutate(genValidDoc(int(0,6)));if(r<0.85)return structuredViolation();return randomJunk(int(0,200));}';
  globalThis.ESON_FUZZ_CFG={iters:count,seed:0xC0FFEE};
  const js=await transform(src,{loader:'ts',format:'esm',target:'es2019'});
  const {generate}=await import('data:text/javascript;base64,'+Buffer.from(js.code).toString('base64'));
  const stream=createWriteStream(corpus);let accepted=0;
  for(let i=0;i<count;i++){const s=generate();let v;try{v=JSON.parse(s)}catch{await append(stream,[s,null,null]);continue}accepted++;await append(stream,[s,signature(v),signature(v,true)])}
  await finish(stream);console.log('FIXED CORPUS',process.version,{count,accepted});
}else if(mode==='replay'){
  const bundle=await build({stdin:{contents:"export {parseJson} from './src/parse';export {stringify,install} from './src/index';",resolveDir:project,loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',logLevel:'error'});
  const {parseJson,stringify,install}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  install({json2Source:readFileSync(new URL('../vendor/json2.raw.js',import.meta.url),'utf8')});
  const stream=createWriteStream(outputs),failures=[];let tested=0,accepted=0,nativeMismatch=0;
  for await(const line of createInterface({input:createReadStream(corpus),crlfDelay:Infinity})){
    if(tested>=count)break;
    const [s,expected,projection]=JSON.parse(line);const i=tested++;let v,got=null;
    try{v=parseJson(s);got=signature(v)}catch{}
    if(got!==expected){failures.push({i,s,expected,got,stage:'parse'});if(failures.length>=20)break;continue}
    if(expected===null)continue;accepted++;
    const out=stringify(v);
    if(typeof out!=='string'){failures.push({i,s,stage:'stringify-type'});continue}
    let rt=null;try{rt=signature(parseJson(out))}catch{}
    if(rt!==projection)failures.push({i,s,out,stage:'roundtrip',rt,projection});
    // Native verdict is diagnostic only; do not make it the test oracle.
    try{if(signature(JSON.parse(s))!==expected)nativeMismatch++}catch{nativeMismatch++}
    await append(stream,[i,out,projection]);
    if(failures.length>=20)break;
  }
  await finish(stream);console.log('REPLAY',process.version,{tested,accepted,nativeMismatch,failures:failures.length});
  if(failures.length){console.log(JSON.stringify(failures.slice(0,3)));process.exitCode=1}
}else if(mode==='verify-output'){
  assertOracle();let tested=0,failures=0;
  for await(const line of createInterface({input:createReadStream(outputs),crlfDelay:Infinity})){
    const [i,s,expected]=JSON.parse(line);tested++;let got=null;try{got=signature(JSON.parse(s))}catch{}
    if(got!==expected){failures++;if(failures<=3)console.log('OUTPUT MISMATCH',i,s.slice(0,200))}
  }
  console.log('INDEPENDENT OUTPUT VERIFICATION',process.version,{tested,failures});
  if(failures)process.exitCode=1;
}else throw Error('unknown mode');
