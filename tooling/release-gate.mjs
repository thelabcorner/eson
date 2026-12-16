// Full Windows release qualification, not a deploy or publish command.
import {execFileSync} from 'node:child_process';
import {existsSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const estc=process.env.ESTC_PATH||join(root,'..','extendscript-toolchain','bin','estc.mjs');
const artifacts=['ESON.jsx','vendor-eson.js','ESON-runtime.jsx','vendor-eson-runtime.js','ESON.facade.jsx','ESON.accel.jsx','ESON.accel.min.jsx'].map(n=>join(root,'dist',n));
const env={...process.env,ESTC_PATH:estc,ESTC_ROOT:process.env.ESTC_ROOT||dirname(dirname(estc))};
function run(bin,args){execFileSync(bin,args,{cwd:root,env,stdio:'inherit'});}
function staticCheck(){run(process.execPath,[estc,'check',...artifacts,'--no-target']);}
if(process.argv.includes('--check-only')){staticCheck();process.exit(0);}
const suite=process.env.ESON_SUITE_DIR;
if(!suite||!existsSync(join(suite,'y_object.json'))&&!existsSync(join(suite,'y_array_empty.json')))throw Error('Set ESON_SUITE_DIR to JSONTestSuite/test_parsing');
const npm=process.env.npm_execpath;
if(!npm||!existsSync(npm))throw Error('Invoke npm run release:gate');
if(process.platform!=='win32')throw Error('Full native release gate requires Windows x64');
const fuzzNode=process.env.ESON_FUZZ_NODE||process.execPath;
run(process.execPath,[npm,'run','verify']);
run(fuzzNode,['tests/fuzz.mjs','100000']);
run(fuzzNode,['tests/json-suite.mjs',suite]);
// Windows may retain loaded DLLs until host exit. Build a unique native
// directory on each run, retaining the canonical PE export name.
const nativeDir=join(root,'native','build','gate-'+process.pid+'-'+Date.now());
env.ESON_NATIVE_DLL=join(nativeDir,'ESONJson.dll');
run('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(root,'native','build.ps1'),'-OutputDirectory',nativeDir]);
copyFileSync(env.ESON_NATIVE_DLL,join(root,'dist','ESONJson.dll'));
run(process.execPath,[npm,'run','build:accel:strict']);
staticCheck();
run(process.execPath,['tests/live-hardening.mjs']);
run(process.execPath,['tests/eson-artifacts-live.mjs']);
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const legacy=join(env.LOCALAPPDATA,'espack','ESB64Native_v2.dll');
const legacyBefore=existsSync(legacy)?hash(legacy):null;
run(process.execPath,['tests/live-native-release.mjs',suite]);
const receipt=JSON.parse(readFileSync(join(root,'dist','ESON.dependencies.json'),'utf8'));
const accelDir=receipt.esb64AcceleratorVersion==='2'?join(env.LOCALAPPDATA,'espack'):join(env.LOCALAPPDATA,'espack','v'+receipt.esb64AcceleratorVersion);
const accelHash=hash(join(accelDir,receipt.esb64AcceleratorFilename));
const payloadHash=hash(join(env.LOCALAPPDATA,'eson','ESONJson_v2.dll'));
if(accelHash!==receipt.esb64DLLSHA256||payloadHash!==receipt.esonDLLSHA256||hash(join(root,'dist','ESONJson.dll'))!==receipt.esonDLLSHA256)throw Error('Live native cache identity does not match composed release bytes');
if(legacyBefore&&hash(legacy)!==legacyBefore)throw Error('Legacy v2 cache changed during qualification');
writeFileSync(join(root,'audit-evidence','native-cache-verification.json'),JSON.stringify({acceleratorVersion:receipt.esb64AcceleratorVersion,accelHash,payloadHash,legacyBefore,legacyAfter:existsSync(legacy)?hash(legacy):null},null,2)+'\n');
console.log('Native cache identity and legacy coexistence verified');
console.log('ESON RELEASE GATE PASSED');
