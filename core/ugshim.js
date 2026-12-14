// Minimal browser shim for running the engine without a DOM (Web Worker style)
(function(G){
  const mk=()=>{const f=function(){};return new Proxy(f,{get(t,k){if(k===Symbol.toPrimitive)return()=>'';if(k==='then'||k==='nodeType')return undefined;if(k===Symbol.iterator)return function*(){};if(k==='length')return 0;if(k==='style'||k==='dataset'||k==='classList')return mk();return mk()},apply(){return mk()},construct(){return mk()},set(){return true},has(){return false}})};
  G.window=G; G.self=G; G.globalThis=G;
  if(!G.location) G.location={hostname:'',host:'',href:'about:blank',protocol:'about:',origin:'null',pathname:'',search:'',hash:'',reload(){},assign(){},replace(){}};
  G.document=mk();
  const mem={};G.localStorage=G.sessionStorage={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]},clear(){},key:()=>null,length:0};
  for(const c of ['Node','Element','HTMLElement','HTMLImageElement','HTMLCanvasElement','HTMLAudioElement','Image','Audio','IntersectionObserver','ResizeObserver','MutationObserver','DOMParser','FontFace'])
    if(!G[c]) G[c]=class{constructor(){return mk()}};
  if(!G.requestAnimationFrame) G.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),16);
  if(!G.cancelAnimationFrame) G.cancelAnimationFrame=id=>clearTimeout(id);
  G.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  G.getComputedStyle=()=>mk(); G.innerWidth=1280; G.innerHeight=800; G.devicePixelRatio=1;
  if(!G.addEventListener){const L={};G.addEventListener=(t,f)=>{(L[t]=L[t]||[]).push(f)};G.removeEventListener=()=>{};G.dispatchEvent=()=>true;}
  G.fetch=()=>Promise.reject(new Error('offline')); G.XMLHttpRequest=function(){throw new Error('offline')}; G.WebSocket=function(){throw new Error('offline')};
  G.open=()=>null; G.alert=()=>{}; G.confirm=()=>false; G.prompt=()=>null;
  const stub=new Proxy(function(){},{get(t,k){if(k==='then')return r=>r({data:null,error:{message:'offline'}});return stub},apply(){return stub}});
  G.supabase={createClient:()=>stub};
  G.CDN='https://offline.invalid/';G.BUILD='offline';G.ONLINE=100;G.SPREAD=0;G.LEAVE=5;
  G.LANG_PICK={pref:'fr',lang:'fr',LANGS:['fr']};G.LANG_FILES={fr:[]};
})(globalThis);
