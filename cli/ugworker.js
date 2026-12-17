// Luồng mô phỏng (Node worker_threads): nạp file game của bạn, chạy offline (không mạng, không DOM).
const vm=require('vm'),fs=require('fs'),path=require('path');
const {parentPort,workerData}=require('worker_threads');
const CORE=require(path.join(__dirname,'..','core','ugcore.js'));
process.on('uncaughtException',()=>{});process.on('unhandledRejection',()=>{});
const raw=fs.readFileSync(workerData.bundle,'utf8');
const P=CORE.patchCode(raw); if(P.code&&process.env.UG_NOMEMO)P.code=P.code.replace('.__sv&&','.__sv&&false&&'); if(!P.code){parentPort.postMessage({fail:'Không nhận ra cấu trúc file game'});return;}
const CustomEvent=globalThis.CustomEvent||class extends Event{constructor(t,o){super(t,o);this.detail=o&&o.detail!==undefined?o.detail:null}};
// Chỉ giữ hẹn giờ 0 ms (mô phỏng cần để nhường lượt); bỏ hẹn giờ giao diện của game (bản mới có vòng lặp làm đầy bộ nhớ)
const ctx={AbortController,AbortSignal,atob,btoa,Blob,Headers,Request,Response,DOMException,console:{log(){},warn(){},error(){},info(){},debug(){}},setTimeout:(f,ms,...a)=>(+ms||0)<=1?setTimeout(f,0,...a):0,clearTimeout,setInterval:()=>0,clearInterval(){},performance,queueMicrotask,URL,TextEncoder,TextDecoder,Intl,MessageChannel,structuredClone,Event,EventTarget,CustomEvent,crypto:require('crypto').webcrypto,navigator:{language:'fr',languages:['fr'],userAgent:'ugopt'},location:{origin:'null',href:'about:blank',pathname:'/',search:'',hash:'',hostname:''},fetch:()=>Promise.reject(new Error('offline'))};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','core','ugshim.js'),'utf8'),ctx);vm.runInContext('globalThis.__FAST=true',ctx);
try{vm.runInContext(P.code,ctx,{filename:'game.js'})}catch(e){}
const PC=ctx.__PC; if(!PC||!PC.Underground){parentPort.postMessage({fail:'Không tìm thấy bộ máy Underground'});return;}
// --shiny N: bản shiny mạnh hơn bản thường N% (thay cho thưởng Pokédex shiny, vốn bằng 0 khi mô phỏng)
if(workerData.shb!=null&&PC.CONFIG){PC.CONFIG.SHINY_DEX={...(PC.CONFIG.SHINY_DEX||{}),ON:false};PC.CONFIG.SHINY_STAT_BONUS=+workerData.shb;}
{const proto=Object.getPrototypeOf(PC);for(const k of CORE.moduleNames(raw)){const v=proto[k];if(v!==undefined)try{Object.defineProperty(PC,k,{value:v,writable:true,configurable:true,enumerable:true})}catch(e){}}
 try{const T=PC.TASTES,om=T.mult,wm=new WeakMap();T.mult=function(t,st){if(!t||typeof t!=='object')return om.call(this,t,st);let mm=wm.get(t);if(!mm){mm=new Map();wm.set(t,mm)}let v=mm.get(st);if(v===undefined){v=om.call(this,t,st);mm.set(st,v)}return v}}catch(e){}
 try{const S0=PC.STORY,oc=S0.capOf,cm=new Map();S0.capOf=function(c){if(cm.has(c))return cm.get(c);const v=oc.call(this,c);cm.set(c,v);return v};const ol=S0.levelCap,lm=new Map();S0.levelCap=function(a){const k=(a?a.unlocked:'-')+'|'+(a&&a.badges?a.badges.length:'-');if(lm.has(k))return lm.get(k);const v=ol.call(this,a);lm.set(k,v);return v}}catch(e){}}
const G=PC.Game,U=PC.Underground,ST=PC.STORY;G.reset();
const regs=ST.REGIONS.filter(r=>r.dex&&!r.follows);
function setRegions(upto){let idx=regs.findIndex(r=>r.key===upto);if(idx<0)idx=regs.length-1;let maxCh=0;regs.slice(0,idx+1).forEach(r=>{maxCh=Math.max(maxCh,...ST.chaptersOf(r.key))});
  const unlocked=maxCh+1,badges=[];ST.CHAPTERS.forEach((c,i)=>{if(i<unlocked)c.steps.forEach(s=>{if(s.kind==='gym'&&s.badge)badges.push(s.badge)})});G.S.adv={unlocked,badges,chapter:Math.min(unlocked,ST.CHAPTERS.length-1)};}
function buildMon(sp,push){const m=G.makeMon(sp.id,Math.max(1,Math.min(100,sp.level|0||100)),{shiny:!!sp.shiny});if(sp.rank>0)m.rank=Math.min(5,sp.rank|0);
  const like=sp.like&&sp.like!==sp.hate?sp.like:null,hate=sp.hate||null;if(like||hate){const up={};if(like)up[like]=PC.TASTES.finv(0.2);m.taste={h:hate,up,sw:{},n:1};}
  if(sp.ban&&sp.ban.length)m.ban=[...sp.ban];if(push!==false)G.S.mons.push(m);return m;}
eval(fs.readFileSync(path.join(__dirname,'..','core','ugcov.js'),'utf8'));   // định nghĩa covData(specs,from) — giống hệt bản trong web
const seedRandom=s=>vm.runInContext('Math.random=(()=>{let s='+(s>>>0)+';return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}})()',ctx);
async function run(d){setRegions(d.region);const recs=[];
  for(let i=0;i<d.n;i++){G.S.mons.length=0;G.S.team=[];if(d.seed!=null)seedRandom(d.seed+i);
    const mons=d.team.map(sp=>buildMon(sp));const r=await U.simulate(mons,U.themeOf(d.theme),d.from,null);
    let L=null;try{L=U.lootSum({res:{loot:r.loot}},r.floors,r.loot)}catch(x){}L=L||{money:0,shards:0,geodes:[0,0,0,0,0]};
    recs.push({f:r.floors,lost:r.lost||null,g:r.guards||0,m:L.money||0,s:L.shards||0,geo:(L.geodes||[0,0,0,0,0]).slice(0,5)});}
  return recs;}
parentPort.on('message',async m=>{try{let r;if(m.op==='run')r=await run(m);else if(m.op==='cov'){setRegions(m.region);r=covData(m.specs,m.from||1);}else if(m.op==='meta'){r={themes:PC.CONFIG.UNDERGROUND.THEMES.map(t=>t.key),species:PC.POKEDEX.map(x=>({id:x.id,key:x.key,num:x.num??x.id,types:x.types,bst:Object.values(x.stats).reduce((a,b)=>a+b,0),leg:!!(x.legendary||x.mythical),mega:!!(PC.FORMS&&PC.FORMS.isMega&&PC.FORMS.isMega(x.id))})),memo:P.memo};}
  parentPort.postMessage({id:m.id,r});}catch(e){parentPort.postMessage({id:m.id,err:String(e&&e.message||e)})}});
parentPort.postMessage({ready:true,memo:P.memo});
