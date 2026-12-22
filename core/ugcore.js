/* UG core — thuật toán xếp đội Underground, dùng chung cho web, app và dòng lệnh.
   Giá trị 1 chuyến = Géode suprême kỳ vọng tới tầng dừng (nếu vùng đã mở chưa có Géode suprême thì là số tầng).
   Kết quả 1 chuyến lưu bằng 1 số: tầng dừng; số âm = thua Gardien. */
(function(root){
'use strict';
const SEED=(th,from)=>{let h=2166136261;for(const ch of th+'|'+from){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return ((h>>>0)%1000)*1000000};
const VALID=700000;   // chuỗi hạt giống riêng cho bước kiểm lại: không trùng với các chuyến đã dùng để chọn đội
const floorOf=r=>Math.abs(r);
// ---------- luật xếp đội: 3 loài khác nhau, tối đa 1 Mega, Kyurem đen/trắng tách Zekrom/Reshiram ----------
const APART=[[644,64601],[643,64602],[64601,64602]];
const apartOk=ids=>!APART.some(([a,b])=>ids.includes(a)&&ids.includes(b));
const teamOk=ms=>new Set(ms.map(m=>m.num)).size===ms.length&&ms.filter(m=>m.mega).length<=1&&apartOk(ms.map(m=>m.spec.id));
// 1 dòng trong danh sách (id, Lv, Rank, ✨, Thích/Ghét, cấm chiêu) + dữ liệu loài → mục dùng để xếp đội
const entry=(m,sp,label)=>({label,num:sp.num,mega:!!sp.mega,spec:{id:m.id,level:m.level||100,rank:m.rank|0,shiny:!!m.shiny,like:m.like||null,hate:m.hate||null,ban:m.ban||[]}});
// tên hiển thị từ khóa loài: ho-oh → Ho-Oh, gardevoir-mega → Mega Gardevoir
const FIX={'ho-oh':'Ho-Oh','porygon-z':'Porygon-Z','mr-mime':'Mr. Mime','mime-jr':'Mime Jr.'},cap1=k=>FIX[k]||k.replace(/-(ordinary|standard|incarnate|normal|aria|average|land|red-striped)$/,'').split('-').map(w=>w&&w[0].toUpperCase()+w.slice(1)).join(' ');
function nameOf(sp){const k=String(sp.key||''),m=k.match(/^(.+)-(mega|primal)(?:-([xy]))?$/);if(m)return (m[2]==='mega'?'Mega ':'Primal ')+cap1(m[1])+(m[3]?' '+m[3].toUpperCase():'');return cap1(k)+(sp.num===493&&sp.id>1000?' ('+cap1(sp.types[0])+')':'')}
// ---------- chỉnh file game để chạy trong luồng phụ; null = không nhận ra cấu trúc ----------
function moduleNames(code){const m=code.match(/__seal:function\(\)\{if\(![\w$]+\)\{var [\w$]+=\{\};(\[[^\]]*\])/);try{return m?JSON.parse(m[1]):[]}catch(e){return []}}
function patchCode(code){
  const k='});a.TabLock=function(){',i=code.indexOf(k);   // lộ bộ module ra ngoài
  if(i>=0)code=code.slice(0,i)+'});a=Object.create(a);window.__PC=a;a.TabLock=function(){'+code.slice(i+k.length);
  else{const m=code.match(/a=new Proxy\(Object\.create\(null\),\{[\s\S]*?deleteProperty:[\s\S]*?\}\}\);/);if(!m)return null;const e=m.index+m[0].length;code=code.slice(0,e)+'window.__PC=a;'+code.slice(e);}
  // bỏ bước dò trứng nhiệm vụ mỗi lượt (chỉ dùng cho cốt truyện): nhanh hơn, kết quả không đổi
  code=code.replace(/function ([\w$]+)\(\)\{(const [\w$]+=[\w$]+\.S\.adv;for\(const [\w$]+ of [\w$]+\.CHAPTERS\)for\(const [\w$]+ of [\w$]+\.steps\|\|\[\]\)for\(const\[[\w$]+,[\w$]+\]of Object\.entries\([\w$]+\.loot\|\|\{\}\)\)[\w$]+\?\.eggs&&)/,'function $1(){if(globalThis.__FAST)return;$2');
  return code.replace(/(a\.App=\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}),[A-Za-z_$][\w$]*\(\)\}\(\)\}\)\(\);\s*$/,'$1}()})();');   // không cho giao diện game tự khởi động
}
// ---------- ứng viên của 1 biome: chấm nhanh TẤT CẢ tổ hợp, lấy theo từng lớp ----------
// loss[i] = phần máu con i mất để hạ từng Pokémon hoang dã / Gardien của biome (công thức chọn con ra trận của game); với mỗi đối thủ, đội cử con mất ít máu nhất
// lớp 1: K đội tốt nhất; bỏ 5 con xuất hiện nhiều nhất rồi lấy Q đội tiếp theo, lặp lại → luôn có đủ đội không tranh nhau con mạnh
const GUARD_W=.2,lossOf=loss=>loss.map(l=>Float64Array.from([...l.wild.map(x=>Math.sqrt(x)*(1-GUARD_W)/l.wild.length),...l.guard.map(x=>Math.sqrt(x)*GUARD_W/l.guard.length)]));
// danh sách rất lớn (đội lý tưởng từ mọi Pokémon): chỉ xét con mạnh tổng thể + con khắc tốt từng đối thủ của biome
function strong(L){const ids=[...L.keys()];if(L.length<=150)return ids;const sum=L.map(l=>l.reduce((a,v)=>a+v,0)),S=new Set([...ids].sort((a,b)=>sum[a]-sum[b]).slice(0,120));
  for(let k=0;k<L[0].length;k++)[...ids].sort((a,b)=>L[a][k]-L[b][k]).slice(0,4).forEach(i=>S.add(i));return [...S].sort((a,b)=>a-b)}
function covTop(loss,R,K,Q,fixed=[]){const L=lossOf(loss),nf=L[0].length,P=strong(L).filter(i=>!fixed.includes(i));
  const res=[],best=Array.from({length:4},()=>new Float64Array(nf).fill(99)),ix=[...fixed];ix.forEach((i,d)=>{for(let k=0;k<nf;k++)best[d+1][k]=Math.min(best[d][k],L[i][k])});
  (function rec(st){const d=ix.length,b=best[d];if(d===3){if(teamOk(ix.map(i=>R[i]))){let s=0;for(let k=0;k<nf;k++)s+=b[k];res.push({s,ix:[...ix].sort((x,y)=>x-y)})}return}
    for(let p=st;p<P.length;p++){const l=L[P[p]],n=best[d+1];for(let k=0;k<nf;k++)n[k]=l[k]<b[k]?l[k]:b[k];ix.push(P[p]);rec(p+1);ix.pop()}})(0);
  res.sort((a,b)=>a.s-b.s);const out=new Set(),ban=new Set();
  for(let k=K;k>0;k=Q){const L=[];for(const x of res)if(!x.ix.some(i=>ban.has(i))&&L.push(x)>=k)break;if(!L.length)break;const n=new Map();for(const x of L){out.add(x);for(const i of x.ix)n.set(i,(n.get(i)||0)+1)}[...n].sort((a,b)=>b[1]-a[1]).slice(0,5).forEach(e=>ban.add(e[0]))}
  return [...out].map(x=>x.ix);}
// ---------- chọn bộ T đội tổng cao nhất, mỗi con 1 đội, mỗi biome ≤ cap ----------
// gán "giá" cho từng con (nới lỏng Lagrange) → cận trên của tổng; rồi nhánh cận trên các đội còn khả năng nằm trong lời giải
function pack(L,T,cap,N){L=L.map(c=>({c,v:c.v,a:c.ix[0],b:c.ix[1],d:c.ix[2],th:c.th,rc:0}));const capOf=th=>typeof cap==='object'?cap[th]||0:cap,BIG=1e6,used=new Uint8Array(N);let lam=new Float64Array(N),price=lam,best={sel:[],v:-1},ub=1/0;
  const reduce=l=>{for(const x of L)x.rc=x.v-l[x.a]-l[x.b]-l[x.d];L.sort((p,q)=>q.rc-p.rc)};
  const fill=()=>{used.fill(0);const n={},sel=[];let v=0;for(const x of L){if(sel.length>=T)break;if(used[x.a]||used[x.b]||used[x.d]||(n[x.th]||0)>=capOf(x.th))continue;used[x.a]=used[x.b]=used[x.d]=1;n[x.th]=(n[x.th]||0)+1;sel.push(x);v+=x.v+BIG}if(v>best.v)best={sel,v}};
  for(let it=0;it<250;it++){reduce(lam);if(it<30||it%4===0)fill();
    const n={},use=new Uint8Array(N);let k=0,z=0;for(const x of L){if(k>=T||x.rc<=0)break;if((n[x.th]||0)>=capOf(x.th))continue;n[x.th]=(n[x.th]||0)+1;k++;z+=x.rc;use[x.a]++;use[x.b]++;use[x.d]++}
    for(const l of lam)z+=l;if(z<ub-1e-9){ub=z;price=lam.slice()}
    let g=0;for(let i=0;i<N;i++)if(lam[i]>0||use[i]>1)g+=(1-use[i])**2;const step=1.2*Math.pow(.985,it)*Math.max(1,ub-best.v%BIG)/Math.max(1,g);
    for(let i=0;i<N;i++)lam[i]=Math.max(0,lam[i]-step*(1-use[i]));}
  reduce(price);fill();let lamSum=0;for(const l of price)lamSum+=l;
  let exact=best.sel.length===T,nodes=0;
  if(exact){let bv=best.v-T*BIG;const last=L.slice(0,T-1).reduce((s,x)=>s+x.rc,0),P=L.filter(x=>last+x.rc+lamSum>bv),S=[0];for(const x of P)S.push(S[S.length-1]+x.rc);used.fill(0);const n={},sel=[];
    (function dfs(s,rc,v){const need=T-sel.length;if(!need){if(v>bv+1e-9){bv=v;best={sel:[...sel],v:v+T*BIG}}return}
      for(let i=s;i+need<=P.length;i++){if(rc+S[i+need]-S[i]+lamSum<=bv+1e-9)return;if(++nodes>4e5){exact=false;return}const x=P[i];if(used[x.a]||used[x.b]||used[x.d]||(n[x.th]||0)>=capOf(x.th))continue;
        used[x.a]=used[x.b]=used[x.d]=1;n[x.th]=(n[x.th]||0)+1;sel.push(x);dfs(i+1,rc+x.rc,v+x.v);sel.pop();n[x.th]--;used[x.a]=used[x.b]=used[x.d]=0;if(!exact)return;}})(0,0,0);}
  const v=best.v-best.sel.length*BIG;return {sel:best.sel.map(x=>x.c),v,ub:exact?v:Math.max(v,ub),exact,price};}
// ---------- phòng thử: nhớ kết quả từng đội, chạy thêm khi cần; mọi đội cùng biome dùng chung chuỗi hạt giống nên so sánh công bằng ----------
function lab(j,env,onProg){const R=j.roster,memo=new Map(),val=j.curve?r=>j.curve[Math.min(j.curve.length-1,floorOf(r))]:floorOf;
  const get=(th,ix)=>{const k=th+'|'+ix.join();let c=memo.get(k);if(!c)memo.set(k,c={th,ix,recs:[],sum:0,sq:0,v:0});return c};
  async function more(label,list,n){list=[...new Set(list)].filter(c=>c.recs.length<n);const tot=list.reduce((a,c)=>a+n-c.recs.length,0);let done=0;if(!tot)return;onProg(0,tot,label);
    const out=await env.run(list.map(c=>({team:c.ix.map(i=>R[i].spec),theme:c.th,n:n-c.recs.length,seed:SEED(c.th,j.from)+c.recs.length})),k=>{done+=k;onProg(done,tot,label)});
    list.forEach((c,i)=>{for(const r of out[i]){const v=val(r)+floorOf(r)/1000;c.recs.push(r);c.sum+=v;c.sq+=v*v}c.v=c.sum/c.recs.length});}
  // sai số chuẩn của trung bình (độ lệch gộp chung để đội mới chạy vài lần cũng ước lượng được)
  const sd=()=>{let a=0,b=0;for(const c of memo.values())if(c.recs.length>9){a+=c.sq-c.sum*c.sum/c.recs.length;b+=c.recs.length-1}return b?Math.sqrt(a/b):30};
  // kiểm lại bằng chuyến mới hoàn toàn: con số báo ra không bị "ăn may" lúc chọn
  async function validate(label,list,n){let done=0;onProg(0,list.length*n,label);const jobs=m=>list.map(c=>({team:c.ix.map(i=>R[i].spec),theme:c.th,n:m,seed:SEED(c.th,j.from)+VALID+(j.salt||0)})),up=k=>{done+=k;onProg(done,list.length*n,label)};
    let out=await env.run(jobs(n),up,j.real);
    // đối chiếu lần cuối vài chuyến của từng đội với bộ máy thật; nếu lệch thì chạy lại toàn bộ bằng bộ máy thật
    const bad=async()=>(await env.run(jobs(3),null,true)).some((r,i)=>r.some((x,k)=>x!==out[i][k]));if(env.fast&&!j.real&&await bad()&&await bad()){env.distrust();out=await env.run(jobs(n),null,true)}
    return list.map((c,i)=>{const recs=out[i],v=recs.map(val),m=v.reduce((a,b)=>a+b,0)/n;return {th:c.th,ix:c.ix,recs,exp:j.curve?m/1000:null,se:Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/Math.max(1,n-1)/n)/(j.curve?1000:1),mean:recs.reduce((a,r)=>a+floorOf(r),0)/n}});}
  return {memo,get,more,sd,validate};}
// đồ rơi trung bình mỗi chuyến: [géode 0…4, tiền, mảnh], tính từ đường rơi đồ kỳ vọng nên không bị nhiễu may rủi
const lootAvg=(recs,L)=>[...L.geo,L.money,L.shards].map(c=>+(recs.reduce((a,r)=>a+c[floorOf(r)],0)/Math.max(1,recs.length)).toFixed(3));
const byV=(a,b)=>b.v-a.v;
async function prepare(j,env,onProg){onProg(0,1,'Chuẩn bị: đối chiếu bộ máy nhanh với game, lấy dữ liệu biome');const fast=await env.check(j.roster.map(r=>r.spec)),CV=await env.cov(j.roster.map(r=>r.spec),j.from);
  if(CV.curve&&CV.curve[CV.curve.length-1]>0)j.curve=CV.curve;return {fast,CV};}
// ---------- xếp T đội ----------
async function optimize(j,env,onProg=()=>{}){j={...j};const R=j.roster,N=R.length,plan=j.plan&&Object.keys(j.plan).length?j.plan:null,TH=plan?Object.keys(plan):j.themes,cap=plan||j.cap,T=Math.min(plan?Object.values(plan).reduce((a,b)=>a+b,0):j.teams,Math.floor(N/3));
  const {fast,CV}=await prepare(j,env,onProg),FIN=Math.max(200,j.runs||0),X=lab(j,env,onProg);
  // bộ máy nhanh: thử rất rộng; bộ máy thật (chậm ~190 lần): thu hẹp phạm vi
  const eps=j.curve?1.5:.7,B=fast?{K:700,Q:150,n0:4,k1:300,n1:16,k2:70,n2:60,seeds:12,z:1.4,eps,top:100}:{K:60,Q:12,n0:3,k1:30,n1:6,k2:12,n2:20,seeds:3,z:.8,eps:4*eps,top:12};
  const all=()=>[...X.memo.values()],sig=s=>s.map(c=>c.th+c.ix).sort().join();
  let P,last='',stable=false;const rc=c=>c.v-P.price[c.ix[0]]-P.price[c.ix[1]]-P.price[c.ix[2]]; // giá trị đội sau khi trừ "giá" 3 thành viên: đội yếu hơn nhưng không tranh con mạnh vẫn được giữ
  const halve=async(label,list)=>{for(const [n0,k,n] of [[B.n0,B.k1,B.n1],[B.n1,B.k2,B.n2]]){P=pack(all().filter(c=>c.recs.length>=n0),T,cap,N);const keep=TH.flatMap(th=>list.filter(c=>c.th===th).sort((a,b)=>rc(b)-rc(a)).slice(0,k));await X.more(label,keep,n);list=keep}};
  const SW=Object.fromEntries(TH.map(th=>[th,strong(lossOf(CV.loss[th]))]));
  const c0=TH.flatMap(th=>covTop(CV.loss[th],R,B.K,B.Q).map(ix=>X.get(th,ix)));for(const s of j.seeds||[])if(TH.includes(s.th)&&teamOk(s.ix.map(i=>R[i])))c0.push(X.get(s.th,[...s.ix].sort((a,b)=>a-b)));
  await X.more('Bước 1/4: thử các đội khắc biome tốt nhất',c0,B.n0);await halve('Bước 1/4: chạy kỹ các đội mạnh',c0);
  for(let round=1;round<=8;round++){
    // xếp đội → chạy thêm các đội đã chọn và các đội mà sai số còn đủ lớn để chen vào lời giải → lặp tới khi ổn định
    const lb='Bước 3/4: xác nhận các đội dẫn đầu (vòng '+round+')';
    for(let it=0;it<(stable?4:2);it++){P=pack(all().filter(c=>c.recs.length>=B.n1),T,cap,N);const sd=X.sd(),low=Math.min(...P.sel.map(rc)),hope=c=>rc(c)+B.z*sd*Math.sqrt(1/c.recs.length-1/FIN)-low;
      const doubt=all().filter(c=>c.recs.length<FIN&&hope(c)>B.eps).sort((a,b)=>hope(b)-hope(a)).slice(0,B.top),todo=P.sel.filter(c=>c.recs.length<FIN);if(!todo.length&&!doubt.length)break;
      await X.more(lb,todo,FIN);for(const n of [B.n2,FIN])await X.more(lb,doubt.filter(c=>c.recs.length<n&&(n===B.n2||c.recs.length>=B.n2)),n);}
    if(stable)break;if(sig(P.sel)===last){stable=true;continue}last=sig(P.sel);
    // đổi từng thành viên của các đội tốt nhất với mọi con khác
    const top=[...P.sel,...TH.flatMap(th=>all().filter(c=>c.th===th&&c.recs.length>=B.n2).sort((a,b)=>rc(b)-rc(a)).slice(0,B.seeds))],nb=new Set();
    for(const c of new Set(top))for(let p=0;p<3;p++)for(const i of SW[c.th]){if(c.ix.includes(i))continue;const ix=c.ix.map((x,q)=>q===p?i:x).sort((a,b)=>a-b);if(!X.memo.has(c.th+'|'+ix.join())&&teamOk(ix.map(i=>R[i])))nb.add(X.get(c.th,ix))}
    await X.more('Bước 2/4: đổi từng thành viên (vòng '+round+')',[...nb],B.n0);await halve('Bước 2/4: chạy kỹ các đội mới (vòng '+round+')',[...nb]);
  }
  P=pack(all().filter(c=>c.recs.length>=FIN),T,cap,N); // chốt: chỉ chọn trong các đội đã chạy đủ
  const teams=await X.validate('Bước 4/4: kiểm lại bằng chuyến mới',P.sel,FIN);
  return {teams:teams.sort((a,b)=>(b.exp??b.mean)-(a.exp??a.mean)),N,tried:X.memo.size,runs:FIN,obj:j.curve?'geo':'floor',fast:env.fast,exact:P.exact,gap:Math.max(0,P.ub-P.v)/Math.max(1e-9,P.ub)};}
// ---------- tìm đội tốt nhất cho 1 biome, có thể chọn trước 0–2 con ----------
async function search(j,env,onProg=()=>{}){j={...j};const R=j.roster,{fast,CV}=await prepare(j,env,onProg),X=lab(j,env,onProg),FIN=Math.max(200,j.runs||0),top=j.top||10,ST=fast?[[6000,4],[900,16],[160,60],[40,FIN]]:[[300,3],[60,10],[12,40],[4,FIN]];
  let L=covTop(CV.loss[j.theme],R,ST[0][0],0,j.fixed).map(ix=>X.get(j.theme,ix));const tried=L.length;
  for(const [k,n] of ST){L=L.sort(byV).slice(0,Math.max(k,top));await X.more('Vòng '+n+' chuyến mỗi đội',L,n)}
  return {teams:await X.validate('Kiểm lại bằng chuyến mới',L.sort(byV).slice(0,top),FIN),tried,runs:FIN,obj:j.curve?'geo':'floor',fast:env.fast};}
// ---------- chạy thử 1 hay nhiều đội có sẵn ----------
async function trial(j,env,onProg=()=>{}){j={...j};await prepare(j,env,onProg);const X=lab(j,env,onProg);return {teams:await X.validate('Chạy thử',j.teams,j.runs),fast:env.fast,runs:j.runs,obj:j.curve?'geo':'floor'};}
const api={floorOf,apartOk,teamOk,entry,nameOf,moduleNames,patchCode,covTop,pack,lootAvg,optimize,search,trial};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UGCORE=api;
})(typeof self!=='undefined'?self:this);
