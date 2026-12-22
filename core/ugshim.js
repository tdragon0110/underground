/* Môi trường giả để chạy file game trong luồng phụ: không trang web, không mạng, không hẹn giờ. Dùng chung cho web (Web Worker) và app (Node vm). */
function ugShim(G){
  const mk=()=>new Proxy(function(){},{get(t,k){if(k===Symbol.toPrimitive)return()=>'';if(k==='then'||k==='nodeType')return undefined;if(k===Symbol.iterator)return function*(){};return k==='length'?0:mk()},apply:mk,construct:mk,set:()=>true,has:()=>false});
  const store=()=>{const m={};return {getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]},clear(){},key:()=>null,length:0}},no=()=>{throw new Error('offline')},nop=()=>{};
  G.window=G.self=G;G.document=mk();G.localStorage=store();G.sessionStorage=store();
  if(!G.location)G.location={hostname:'',host:'',href:'about:blank',protocol:'about:',origin:'null',pathname:'',search:'',hash:'',reload:nop,assign:nop,replace:nop};
  for(const c of ['Node','Element','HTMLElement','HTMLImageElement','HTMLCanvasElement','HTMLAudioElement','Image','Audio','IntersectionObserver','ResizeObserver','MutationObserver','DOMParser','FontFace'])if(!G[c])G[c]=class{constructor(){return mk()}};
  Object.assign(G,{requestAnimationFrame:()=>0,cancelAnimationFrame:nop,matchMedia:()=>({matches:false,addEventListener:nop,removeEventListener:nop,addListener:nop,removeListener:nop}),getComputedStyle:mk,innerWidth:1280,innerHeight:800,devicePixelRatio:1,
    fetch:()=>Promise.reject(new Error('offline')),XMLHttpRequest:no,WebSocket:no,EventSource:no,importScripts:no,open:()=>null,alert:nop,confirm:()=>false,prompt:()=>null,
    CDN:'https://offline.invalid/',BUILD:'offline',ONLINE:100,SPREAD:0,LEAVE:5,LANG_PICK:{pref:'fr',lang:'fr',LANGS:['fr']},LANG_FILES:{fr:[]}});
  try{G.navigator.sendBeacon=()=>false}catch(e){}
  const db=new Proxy(function(){},{get:(t,k)=>k==='then'?r=>r({data:null,error:{message:'offline'}}):db,apply:()=>db});G.supabase={createClient:()=>db};
  if(G.addEventListener)for(const t of ['error','unhandledrejection'])G.addEventListener(t,e=>{try{e.preventDefault()}catch(x){}});
  else Object.assign(G,{addEventListener:nop,removeEventListener:nop,dispatchEvent:()=>true});
  // chỉ giữ hẹn giờ 0 ms (mô phỏng cần để nhường lượt); bỏ đồng hồ giao diện của game
  // trong trình duyệt dùng MessageChannel thay cho hẹn giờ: trình duyệt hãm hẹn giờ khi bạn chuyển sang tab khác
  let later=G.setTimeout.bind(G);if(G.postMessage&&G.MessageChannel){const c=new G.MessageChannel(),q=[];c.port1.onmessage=()=>q.shift()();later=f=>{q.push(f);c.port2.postMessage(0)}}
  G.setTimeout=(f,t,...a)=>{if((+t||0)<=1)later(()=>{try{f(...a)}catch(x){}},0);return 0};G.setInterval=()=>0;
  // xúc xắc có hạt giống (mulberry32), gắn trước khi nạp game vì game giữ lại tham chiếu tới Math.random
  let s=Math.floor(Math.random()*4294967296)>>>0;const next=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
  // Chrome mới (tầng tối ưu Maglev) thỉnh thoảng gọi hàm so sánh của sort 2 lần, làm game tung thừa xúc xắc khi 2 bên bằng tốc độ → tự sắp danh sách 2 phần tử
  const AP=G.Array.prototype,sort=AP.sort;Object.defineProperty(AP,'sort',{writable:true,configurable:true,value:function(f){const a=this[0],b=this[1];if(!f||this.length!==2||a===undefined||b===undefined)return sort.call(this,f);if(f(b,a)<0){this[0]=b;this[1]=a}return this}});
  G.Math.random=next;G.__rng={next,get:()=>s,set(v){s=v>>>0}};G.__FAST=true;
}
if(typeof module!=='undefined'&&module.exports)module.exports=ugShim;
