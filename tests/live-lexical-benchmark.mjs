// Non-destructive, paired in-engine comparison. No document or installation
// changes; artifacts are loaded in private closures. No native DLL needed.
import {pathToFileURL,fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {writeFileSync} from 'node:fs';
const estc=process.env.ESTC_PATH||fileURLToPath(new URL('../../extendscript-toolchain/bin/estc.mjs',import.meta.url));
const {createComToolRunner}=await import(pathToFileURL(join(dirname(estc),'../src/comtool-compat.mjs')).href);
const COM=createComToolRunner({leaseWaitMs:5000,leaseTtlMs:180000});
const folder=fileURLToPath(new URL('../audit-evidence/',import.meta.url)).replace(/\\/g,'/');
const source=`(function(){
function load(p){
 var f=new File(p);f.encoding='UTF-8';if(!f.open('r'))throw Error('open '+p);
 var s=f.read();f.close();return eval('(function(){'+s+'\\nreturn ESON;})()');
}
var g=$.global,had=Object.prototype.hasOwnProperty.call(g,'ESON'),old=g.ESON;try{\nvar a=load(BASE),b=load(CAND),result=[],assertions=0,sink=0;
function fail(x){throw new Error(x);}
function equal(x,y){if(x!==y)fail('mismatch: '+String(x).substring(0,80)+' != '+String(y).substring(0,80));assertions++;}
function verdict(api,s){try{return [true,api.parse(s)];}catch(e){return [false,String(e)];}}
function compare(s){var x=verdict(a,s),y=verdict(b,s);equal(x[0],y[0]);if(x[0])equal(a.stringify(x[1]),a.stringify(y[1]));}
function repeat(s,n){var parts=[];for(var i=0;i<n;i++)parts[i]=s;return parts.join('');}
for(var c=0;c<65536;c+=257){
 var h=('0000'+c.toString(16)).slice(-4);
 compare('["abc\\\\u'+h+'",{"value":"abc\\\\u'+h+'"}]');
}
for(var k=0;k<32;k++){
 compare('"abc'+String.fromCharCode(k)+'def"');compare('"abc\\\\u'+('0000'+k.toString(16)).slice(-4)+'def"');
}
var edge=['"','"abc','"abc\\\\','"abc\\\\u00ZZ"','["abc","def"]','{"a":1,"b":"abc"}','"'+repeat('a',32768)+'"','"'+repeat('a',32768),'["a\\\\u0000b","'+String.fromCharCode(0x2028)+'"]','["'+String.fromCharCode(0xd83d,0xde00)+'"]'];
for(var q=0;q<edge.length;q++)compare(edge[q]);
var numbers=['-0','-0.0','-0e100','1e400','-1e-400','9007199254740991','9007199254740993','999999999999999','4.9406564584124654e-324','2.2250738585072014e-308','1.7976931348623157e308','01','-00','1.','1e','1e+','--1','+.1','[-,1]','[0x1]','[1.0e+]','[1e2,3]','[1e999,-0]'];
for(var q=0;q<numbers.length;q++){
 var x=verdict(a,numbers[q]),y=verdict(b,numbers[q]);equal(x[0],y[0]);
 if(x[0]&&typeof x[1]==='number'){equal(x[1],y[1]);if(x[1]===0)equal(1/x[1],1/y[1]);}
 else if(x[0])equal(a.stringify(x[1]),a.stringify(y[1]));
}
var rawNul='"a'+String.fromCharCode(0)+'b"';
equal(a.decodeSourceChecked(rawNul),b.decodeSourceChecked(rawNul));
equal(a.decodeSourceChecked('({a:[.5,-Infinity,undefined,NaN]})').a.length,b.decodeSourceChecked('({a:[.5,-Infinity,undefined,NaN]})').a.length);
function workload(n,shape,salt){
 var items=[];
 for(var i=0;i<n;i++){
   var x=i+salt;
   if(shape==='numeric')items[i]={id:x,xy:[x,x/3,-x,0],matrix:[1,0,0,1,x/7,x/9]};
   else {
      var p='M '+x+' 0 L 10 20 Z';
      if(shape==='long')p='M '+x+' 0 '+repeat('C 10 20 30 40 50 60 ',60);
      if(shape==='escaped')p=repeat('"\\\\'+String.fromCharCode(10,9,13,0)+x,16);
      if(shape==='unicode')p=repeat(String.fromCharCode(0x8272,0x5f69,0x00e9,0x03b1,0x0645,0xd83d,0xde00)+' '+x+' ',20);
      items[i]={id:x,name:'Layer '+x,fill:'#18181b',visible:true,path:p,bounds:[x,x/3,200,100]};
   }
 }
 return {document:'artwork-'+salt,items:items};
}
function work(api,docs,reps){for(var i=0;i<reps;i++){for(var j=0;j<docs.length;j++){var v=api.parse(docs[j]);sink+=v.items.length;}}}
function time(api,docs,reps){var reset=$.hiresTimer;work(api,docs,reps);return $.hiresTimer/(reps*docs.length);}
function median(x){var y=x.slice(0);y.sort(function(a,b){return a-b;});return y[Math.floor(y.length/2)];}
var shapes=['numeric','mixed','long','escaped','unicode','pretty'];
for(var z=0;z<shapes.length;z++){
 var shape=shapes[z];
 for(var si=0;si<2;si++){
  var n=si===0?5:50;
  var docs=[],sizes=[];
  for(var d=0;d<3;d++){
    docs[d]=a.stringify(workload(n,shape,d*1000),null,shape==='pretty'?2:undefined);
    sizes[d]=docs[d].length;compare(docs[d]);
  }
  work(a,docs,1);work(b,docs,1);
  var reps=1;while(reps<32){if(time(a,docs,reps)*reps*docs.length>=30000)break;reps*=2;}
  var as=[],bs=[],ratios=[];
  for(var r=0;r<9;r++){
    if((r+z+si)%2===0){as[r]=time(a,docs,reps);bs[r]=time(b,docs,reps);}
    else{bs[r]=time(b,docs,reps);as[r]=time(a,docs,reps);}
    ratios[r]=as[r]/bs[r];
  }
  result.push({shape:shape,records:n,codeUnits:sizes,reps:reps,baselineUs:median(as),candidateUs:median(bs),speedup:median(ratios),baselineSamples:as,candidateSamples:bs,ratios:ratios});
 }
}
return {version:app.version,assertions:assertions,sink:sink,results:result};}finally{if(had)g.ESON=old;else try{delete g.ESON;}catch(e){}}
})()`;
const numeric=process.argv[2]==='numeric';
const final=process.argv[2]==='final';
const code=source.replace('BASE',JSON.stringify(folder+(numeric?'ESON.number-baseline.jsx':'ESON.baseline.jsx'))).replace('CAND',JSON.stringify(folder+(numeric?'ESON.number-regex.jsx':final?'ESON.final.jsx':'ESON.role-specialized.jsx')));
try{
 const st=await COM.run(['status']);console.log('STATUS',JSON.stringify(st));if(!st.ok)throw Error('No reachable host');
 const r=await COM.run(['eval','--code','return '+code],{timeoutMs:150000});
 if(!r.ok){console.log('ERROR',JSON.stringify(r));process.exitCode=1;}
 else {writeFileSync(new URL('../audit-evidence/'+(numeric?'live-number-benchmark.json':final?'live-final-benchmark.json':'live-lexical-benchmark.json'),import.meta.url),JSON.stringify(r.result,null,2));console.log('CHECKS',r.result.assertions);for(const x of r.result.results)console.log(x.shape,x.records,x.codeUnits[0],x.baselineUs.toFixed(1),x.candidateUs.toFixed(1),x.speedup.toFixed(3)+'x');}
}finally{await COM.close()}
