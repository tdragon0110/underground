// Luồng mô phỏng của app/dòng lệnh (Node worker_threads): nạp file game trên máy bạn, chạy offline (không mạng, không trang web).
const vm=require('vm'),fs=require('fs'),path=require('path'),{parentPort,workerData}=require('worker_threads');
const core=f=>path.join(__dirname,'..','core',f),CORE=require(core('ugcore.js'));
process.on('uncaughtException',()=>{});process.on('unhandledRejection',()=>{});
const raw=fs.readFileSync(workerData.bundle,'utf8'),P=CORE.patchCode(raw);
const CustomEvent=globalThis.CustomEvent||class extends Event{constructor(t,o){super(t,o);this.detail=o&&o.detail!==undefined?o.detail:null}},quiet=()=>{};
const ctx=vm.createContext({AbortController,AbortSignal,atob,btoa,Blob,Headers,Request,Response,DOMException,console:{log:quiet,warn:quiet,error:quiet,info:quiet,debug:quiet},setTimeout,clearTimeout,clearInterval:quiet,performance,queueMicrotask,URL,TextEncoder,TextDecoder,MessageChannel,structuredClone,Event,EventTarget,CustomEvent,crypto:require('crypto').webcrypto,navigator:{language:'fr',languages:['fr'],userAgent:'ugopt'}});
vm.runInContext(fs.readFileSync(core('ugshim.js'),'utf8')+';ugShim(globalThis)',ctx);
if(P)try{vm.runInContext(P,ctx,{filename:'game.js'})}catch(e){}
const PC=ctx.__PC;let E=null;
if(PC&&PC.Underground)E=require(core('ugengine.js'))(PC,ctx.__rng,require(core('ugfast.js')),CORE.moduleNames(raw));
parentPort.on('message',async m=>{try{parentPort.postMessage({id:m.id,r:await E.op(m),why:E.why})}catch(e){parentPort.postMessage({id:m.id,err:String(e&&e.message||e)})}});
parentPort.postMessage(E?{ready:true}:{fail:P?'Không tìm thấy bộ máy Underground trong file game':'Không nhận ra cấu trúc file game'});
