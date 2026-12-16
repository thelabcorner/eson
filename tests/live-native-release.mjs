// Target-host certification of the native prefilter and both composed distributions.
// Preserve host globals; never close or modify documents or unload borrowed libraries.
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname,resolve,basename,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const estc=process.env.ESTC_PATH||join(root,'..','extendscript-toolchain','bin','estc.mjs');
const {createComToolRunner}=await import(pathToFileURL(join(dirname(estc),'../src/comtool-compat.mjs')).href);
const COM=createComToolRunner({leaseWaitMs:5000,leaseTtlMs:180000});
const suite=process.env.ESON_SUITE_DIR||process.argv[2];
if(!suite)throw Error('Set ESON_SUITE_DIR to JSONTestSuite/test_parsing');
const corpus=[];let unreadable=0;
for(const name of readdirSync(suite).filter(n=>n.endsWith('.json')).sort()){
 try{const s=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(join(suite,name)));corpus.push([name,s]);}
 catch{unreadable++}
}
function ascii(v){return JSON.stringify(v).replace(/[\u007f-\uffff]/g,c=>'\\u'+('0000'+c.charCodeAt(0).toString(16)).slice(-4))}
const outDir=join(root,'audit-evidence');mkdirSync(outDir,{recursive:true});
const corpusFile=join(outDir,'live-native-corpus.jsx');writeFileSync(corpusFile,'var cases='+ascii(corpus)+';\n');
function p(s){return ascii(s.replace(/\\/g,'/'))}
const dllPath=resolve(process.env.ESON_NATIVE_DLL||join(root,'native','build','ESONJson.dll'));
const dllDir=dirname(dllPath),dllName=basename(dllPath,extname(dllPath));
const results=[];
try{
 const status=await COM.run(['status']);if(!status.ok)throw Error('No reachable host');
 console.log('HOST',status.result.version||status.result.Version,'UTF-8 corpus',corpus.length,'unreadable',unreadable);
 for(const artifact of ['ESON.jsx','ESON.accel.jsx','ESON.accel.min.jsx']){
  const direct=artifact==='ESON.jsx';
  const code=[
  '(function(){',
  'var g=$.global,names=["ESON","ESON_JSON2","ESPAK","ESPACK","__ESPAK_LIBRARIES__","ESB64","ESB64_JSON2","atob","btoa","JSON"],saved=[],i;',
  'for(i=0;i<names.length;i++)saved[i]=[Object.prototype.hasOwnProperty.call(g,names[i]),g[names[i]]];',
  'var j=g.JSON,oldParse=j&&j.parse,oldStringify=j&&j.stringify,folders=ExternalObject.searchFolders;',
  'var api=null,out={artifact:'+ascii(artifact)+',checks:[],mismatches:[],counts:{},mandatory:[]};',
  'function check(n,ok){out.checks.push([n,!!ok]);}',
  'function parse(s){try{return [true,api.parse(s)];}catch(e){return [false,String(e)];}}',
  'function read(p){var f=new File(p);f.encoding="UTF-8";if(!f.open("r"))throw Error("read "+p);var s=f.read();f.close();return s;}',
  'function enable(){return '+(direct?'api.enableNativeGate({dir:'+p(dllDir)+',libName:'+ascii(dllName)+'}).native':'(api.useEspack().caps)')+';}',
  'try{',
  'for(i=0;i<names.length-1;i++)g[names[i]]=void 0;',
  '$.evalFile(new File('+p(join(root,'dist',artifact))+'));api=g.ESON;',
  'out.initial='+ (direct?'enable()':'api.capabilities().native')+';',
  'check("ABI 2 enabled",out.initial.enabled&&out.initial.dllVersion===2&&out.initial.certified>50);',
  'check("search folders restored",folders===ExternalObject.searchFolders);',
  'check("fresh values",(function(){var x=api.parse("{\\"x\\":[]}");x.x.push(1);return api.parse("{\\"x\\":[]}").x.length===0;})());',
  'check("negative zero",1/api.parse("-0")===-Infinity);',
  'check("strict reject",!parse("[01]")[0]&&!parse("{\\"a\\":1} true")[0]);',
  'var left="",right="";for(i=0;i<512;i++){left+="[";right+="]";}',
  'check("depth boundary",parse(left+"0"+right)[0]&&!parse("["+left+"0"+right+"]")[0]);',
  'var emoji=String.fromCharCode(0xd83d,0xde00);check("channel fallback",api.parse("\\""+emoji+"\\"")===emoji&&!parse("1"+String.fromCharCode(0))[0]);',
  'var cases;eval(read('+p(corpusFile)+'));var on=[],off=[];',
  'for(i=0;i<cases.length;i++)on[i]=parse(cases[i][1])[0];',
  'api.disableNativeGate();check("disable",!api.capabilities().native.enabled);',
  'for(i=0;i<cases.length;i++){off[i]=parse(cases[i][1])[0];var n=cases[i][0],k=n.charAt(0);if(!out.counts[k])out.counts[k]=[0,0,0];out.counts[k][0]++;if(on[i])out.counts[k][1]++;if(off[i])out.counts[k][2]++;if(on[i]!==off[i])out.mismatches.push(n);if((k==="y"&&!off[i])||(k==="n"&&off[i]))out.mandatory.push(n);}',
  'check("all readable corpus gate parity",out.mismatches.length===0);',
  'out.reenabled=enable();check("reenable",out.reenabled.enabled);',
  'if(!'+(direct?'true':'false')+'){check("ESPACK native mode",ESPAK.mode()==="native");check("vendor facade",g.JSON.parse===api.parse&&g.JSON.stringify===api.stringify);var oldApi=api,oldB64=g.ESB64;$.evalFile(new File('+p(join(root,"dist",artifact))+'));check("repeated composition identity",g.ESON===oldApi&&g.ESB64===oldB64&&typeof g.ESB64.utf8Decode==="function");}',
  'var payload="[";for(i=0;i<2500;i++)payload+=i+",";payload+="0]";var a=[],b=[];for(i=0;i<5;i++){var q=$.hiresTimer;api.parse(payload);a[i]=$.hiresTimer;}api.disableNativeGate();for(i=0;i<5;i++){var q=$.hiresTimer;api.parse(payload);b[i]=$.hiresTimer;}out.timing={on:a,off:b};',
  '}catch(e){out.error=String(e);}finally{try{if(api)api.disableNativeGate();}catch(e){}try{ExternalObject.searchFolders=folders;}catch(e){}for(i=names.length-1;i>=0;i--){try{if(saved[i][0])g[names[i]]=saved[i][1];else delete g[names[i]];}catch(e){}}if(j){j.parse=oldParse;j.stringify=oldStringify;}}return out;})()'
  ].join('\n');
  const r=await COM.run(['eval','--code','return '+code],{timeoutMs:150000});
  if(!r.ok)throw Error(JSON.stringify(r).slice(0,2000));
  results.push(r.result);console.log(JSON.stringify(r.result));
  // This one valid key cannot be represented exactly in the target ES3 host.
  // Every other mandatory verdict must hold; no silent false-accept waiver.
  if(r.result.error||r.result.checks.some(x=>!x[1])||r.result.mandatory.some(n=>n!=='y_object_escaped_null_in_key.json'))process.exitCode=1;
 }
}finally{writeFileSync(join(outDir,'live-native-release.json'),JSON.stringify({unreadable,results},null,2));await COM.close()}
