/* UG core — thuật toán xếp đội Underground dùng chung cho web và app chạy trên máy (offline).
   Mục tiêu: tổng Géode suprême kỳ vọng (bắt đầu từ tầng 150) hoặc tổng tầng (dưới 150).
   Ứng viên = đội mạnh khi chạy thử + đội khắc cả biome; mô phỏng để chọn; mọi đội dùng chung chuỗi ngẫu nhiên. */
(function(root){
'use strict';
const SEED=(th,from)=>{let h=2166136261;for(const ch of th+'|'+from){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return ((h>>>0)%1000)*1000000;};
function kcombos(idx,k,ok){const res=[],c=[];(function rec(st){if(c.length===k){res.push([...c]);return}for(let i=st;i<idx.length;i++){c.push(idx[i]);if(ok(c))rec(i+1);c.pop()}})(0);return res}
const APART=[[644,64601],[643,64602],[64601,64602]];
const apartOk=ids=>!APART.some(([a,b])=>ids.includes(a)&&ids.includes(b));
// Luật game: mỗi đội chỉ 1 Mega (Souterrain, phiêu lưu, Élite đều vậy)
const megaOk=(ents,extra)=>(extra|0)+ents.filter(e=>e&&e.mega).length<=1;
function codeHash(c){let h=2166136261;for(let i=0;i<c.length;i+=7){h^=c.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)+'.'+c.length.toString(36)}
const packRec=r=>[r.f,r.lost==='guard'?1:r.lost==='wild'?2:0,r.g,r.m,r.s,...(r.geo||[0,0,0,0,0])];
const unpackRec=a=>({f:a[0],lost:a[1]===1?'guard':a[1]===2?'wild':null,g:a[2],m:a[3],s:a[4],geo:[a[5]||0,a[6]||0,a[7]||0,a[8]||0,a[9]||0]});
const specKey=sp=>[sp.id,sp.level|0,sp.rank|0,sp.shiny?1:0,sp.like||'',sp.hate||'',(sp.ban||[]).slice().sort().join('+')].join(':');
function moduleNames(code){const m=code.match(/__seal:function\(\)\{if\(![\w$]+\)\{var [\w$]+=\{\};(\[[^\]]*\])/); try{return m?JSON.parse(m[1]):[]}catch(e){return []}}
function patchCodeX(code){let memo=false;
  const k='});a.TabLock=function(){'; const i=code.indexOf(k);
  if(i>=0) code=code.slice(0,i)+'});a=Object.create(a);window.__PC=a;a.TabLock=function(){'+code.slice(i+k.length);
  else{const m=code.match(/a=new Proxy\(Object\.create\(null\),\{[\s\S]*?deleteProperty:[\s\S]*?\}\}\);/); if(!m) return {code:null,memo:false};
    const e=m.index+m[0].length; code=code.slice(0,e)+'window.__PC=a;'+code.slice(e);}
  code=code.replace(/function ([\w$]+)\(\)\{(const [\w$]+=[\w$]+\.S\.adv;for\(const [\w$]+ of [\w$]+\.CHAPTERS\)for\(const [\w$]+ of [\w$]+\.steps\|\|\[\]\)for\(const\[[\w$]+,[\w$]+\]of Object\.entries\([\w$]+\.loot\|\|\{\}\)\)[\w$]+\?\.eggs&&)/,'function $1(){if(globalThis.__FAST)return;$2');
  // nhớ chỉ số đã tính của từng con (cùng loài, cấp, rank, taste → cùng kết quả): nhanh hơn ~20–50%, kết quả giống hệt
  code=code.replace(/function ([\w$]+)\(([\w$]+)\)\{const ([\w$]+)=([\w$]+)\[\2\.id\]\.stats,([\w$]+)=([\w$]+)\(\2\),([\w$]+)=([\w$]+)\(\2\),/,(m0,fn,h,ye,r,De,Ps,Oa,Zn)=>{memo=true;
    return 'function '+fn+'('+h+'){const __L='+Ps+'('+h+'),__R='+Zn+'('+h+');if('+h+'.__sv&&'+h+'.__si==='+h+'.id&&'+h+'.__sl===__L&&'+h+'.__sr===__R&&'+h+'.__st==='+h+'.taste)return '+h+'.__sv;const __v='+fn+'__0('+h+');'+h+'.__si='+h+'.id;'+h+'.__sl=__L;'+h+'.__sr=__R;'+h+'.__st='+h+'.taste;'+h+'.__sv=__v;return __v}function '+fn+'__0('+h+'){const '+ye+'='+r+'['+h+'.id].stats,'+De+'='+Ps+'('+h+'),'+Oa+'='+Zn+'('+h+'),';});
  if(!memo){ // bản game 16/12: statsOf có thêm tham số (cấp thật / cấp trận)
    code=code.replace(/function ([\w$]+)\(([\w$]+),([\w$]+)\)\{const ([\w$]+)=([\w$]+)\[\2\.id\]\.stats,([\w$]+)=\3\?\2\.level:([\w$]+)\(\2\),([\w$]+)=([\w$]+)\(\2,\3\),/,(m0,fn,h,E,ca,X,qa,Lv,at,Rf)=>{memo=true;
      return 'function '+fn+'('+h+','+E+'){const __L='+E+'?'+h+'.level:'+Lv+'('+h+'),__R='+Rf+'('+h+','+E+');if('+h+'.__sv&&'+h+'.__si==='+h+'.id&&'+h+'.__sl===__L&&'+h+'.__sr===__R&&'+h+'.__st==='+h+'.taste)return Object.assign({},'+h+'.__sv);const __v='+fn+'__0('+h+','+E+');'+h+'.__si='+h+'.id;'+h+'.__sl=__L;'+h+'.__sr=__R;'+h+'.__st='+h+'.taste;'+h+'.__sv=__v;return Object.assign({},__v)}function '+fn+'__0('+h+','+E+'){const '+ca+'='+X+'['+h+'.id].stats,'+qa+'='+E+'?'+h+'.level:'+Lv+'('+h+'),'+at+'='+Rf+'('+h+','+E+'),';});
  }
  return {memo,code:code.replace(/(a\.App=\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}),[A-Za-z_$][\w$]*\(\)\}\(\)\}\)\(\);\s*$/,'$1}()})();')};
}
function covTop(CV,N,TH,numOk,K){
  const chart=CV.chart||{}, eff=(mt,ts)=>ts.reduce((a,t)=>a*((chart[mt]&&chart[mt][t]!=null)?chart[mt][t]:1),1);
  const dmg=(x,y)=>{const ph=x.cat==='phys',A=ph?x.atk:x.spa,D=ph?y.def:y.spd;return (x.pow||80)*(x.types.includes(x.mt)?1.5:1)*eff(x.mt,y.types)*A/Math.max(1,D)};
  const out={};
  for(const th of TH){const F=CV.foes[th]; if(!F){out[th]=[];continue}
    const list=[...F.wild.map(f=>[f,0.5/Math.max(1,F.wild.length)]),...F.guard.map(f=>[f,0.5/Math.max(1,F.guard.length)])];
    const nf=list.length,L=new Float32Array(N*nf),w=new Float32Array(nf); list.forEach(([f,ww],k)=>w[k]=ww);
    for(let i=0;i<N;i++){const m=CV.mons[i];for(let k=0;k<nf;k++){const f=list[k][0],d1=dmg(m,f)/f.hp,d2=dmg(f,m)/m.hp;L[i*nf+k]=Math.log(d1<=0?0.05:d2<=0?8:Math.min(8,Math.max(0.05,d1/d2)));}}
    // danh sách rất lớn (đội lý tưởng từ mọi Pokémon): chỉ xét các con mạnh tổng thể + các con khắc tốt từng đối thủ
    let P=[...Array(N).keys()];
    if(N>150){const avg=i=>{let a=0;for(let k=0;k<nf;k++)a+=w[k]*L[i*nf+k];return a};const S=new Set(P.slice().sort((a,b)=>avg(b)-avg(a)).slice(0,100));
      for(let k=0;k<nf;k++)P.slice().sort((a,b)=>L[b*nf+k]-L[a*nf+k]).slice(0,4).forEach(i=>S.add(i));P=[...S].sort((a,b)=>a-b);}
    let res=[],cut=-Infinity;const tmp=new Float32Array(nf),M=P.length;
    for(let a=0;a<M;a++){const i=P[a];for(let b=a+1;b<M;b++){const j=P[b];for(let k=0;k<nf;k++)tmp[k]=Math.max(L[i*nf+k],L[j*nf+k]);
      for(let c=b+1;c<M;c++){const l=P[c];let sc=0;for(let k=0;k<nf;k++){const v=L[l*nf+k];sc+=w[k]*(v>tmp[k]?v:tmp[k]);}if(sc<=cut)continue;const ix=[i,j,l];if(!numOk(ix))continue;res.push([sc,ix]);
        if(res.length>8*K+2000){res.sort((x,y)=>y[0]-x[0]);res.length=K;cut=res[K-1][0];}}}}
    res.sort((a,b)=>b[0]-a[0]); out[th]=res.slice(0,K).map(x=>x[1]);}
  return out;
}
// Chọn chính xác (nhánh cận) khi số đội ít; trả về null nếu quá nhiều nhánh
function packExact(L,T,CAP,N,M,limit){const items=L.map(c=>({c,m:M(c)})).sort((a,b)=>b.m-a.m).slice(0,300);
  const capOf=th=>typeof CAP==='object'?(CAP[th]||0):CAP,used=new Uint8Array(N),cnt={};let best=[],bv=-1e18,nodes=0,cut=false;
  (function dfs(st,sel,val){if(++nodes>limit){cut=true;return}
    const v=val+sel.length*1e5;if(v>bv){bv=v;best=sel.slice()}if(sel.length===T)return;
    let ub=v,need=T-sel.length;for(let k=st;k<items.length&&need>0;k++,need--)ub+=items[k].m+1e5;if(ub<=bv)return;
    for(let k=st;k<items.length;k++){const x=items[k];if((cnt[x.c.th]||0)>=capOf(x.c.th)||x.c.ix.some(i=>used[i]))continue;
      sel.push(x);x.c.ix.forEach(i=>used[i]=1);cnt[x.c.th]=(cnt[x.c.th]||0)+1;dfs(k+1,sel,val+x.m);
      sel.pop();x.c.ix.forEach(i=>used[i]=0);cnt[x.c.th]--;if(cut)return;}})(0,[],0);
  return cut?null:best.map(x=>x.c);}
function packTeams(L,T,CAP,N,M,iters){if(T<=4){const ex=packExact(L,T,CAP,N,M,3e6);if(ex)return ex;}let bestOf=null,bv=-1e18;for(let rs=0;rs<4;rs++){let sd=(12345+rs*7919)>>>0;const rnd=()=>{sd=(sd+0x6D2B79F5)>>>0;let t=sd;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};const s=packTeams1(L,T,CAP,N,M,iters,rnd);const v=s.reduce((a,c)=>a+M(c),0)+s.length*1e5;if(v>bv){bv=v;bestOf=s}}return bestOf}
function packTeams1(L,T,CAP,N,M,iters,rnd){rnd=rnd||Math.random;
  L=L.map(c=>({c,m:M(c)})).sort((a,b)=>b.m-a.m).slice(0,900);
  const fill=(sel,used,cnt,skip)=>{for(const x of L){if(sel.length>=T)break;if(skip&&rnd()<skip)continue;if((cnt[x.c.th]||0)>=(typeof CAP==='object'?(CAP[x.c.th]||0):CAP))continue;if(x.c.ix.some(i=>used[i]))continue;sel.push(x);x.c.ix.forEach(i=>used[i]=1);cnt[x.c.th]=(cnt[x.c.th]||0)+1;}return sel};
  const build=keep=>{const used=new Uint8Array(N),cnt={};keep.forEach(x=>{x.c.ix.forEach(i=>used[i]=1);cnt[x.c.th]=(cnt[x.c.th]||0)+1});return [keep.slice(),used,cnt]};
  const score=sel=>sel.reduce((a,x)=>a+x.m,0)+sel.length*1e5;
  let best=fill(...build([]),0),bv=score(best),cur=best,cv=bv; const IT=iters||5000;
  for(let it=0;it<IT&&cur.length;it++){
    const r=1+Math.floor(rnd()*Math.min(3,cur.length)); const keep=cur.slice();
    for(let k=0;k<r;k++) keep.splice(Math.floor(rnd()*keep.length),1);
    const cand=fill(...build(keep),it%2?0.3:0); const v=score(cand); const temp=Math.max(0.2,25*(1-it/IT));
    if(v>=cv||rnd()<Math.exp((v-cv)/temp)){cur=cand;cv=v}
    if(v>bv){best=cand;bv=v}
  }
  return best.map(x=>x.c);
}
async function optimize(j,env,onProg){
  onProg=onProg||(()=>{});
  const R=j.roster,N=R.length,PLAN=j.plan&&Object.keys(j.plan).length?j.plan:null,TH=PLAN?Object.keys(PLAN):j.themes,FINAL0=Math.max(30,j.runs),T=Math.min(PLAN?Object.values(PLAN).reduce((a,b)=>a+b,0):j.teams,Math.floor(N/3)),CAP=PLAN||j.cap;
  // ít đội → đủ thời gian chạy kỹ hơn và thử nhiều ứng viên hơn
  const SMALL=T<=4, RF=SMALL?30:15, DTS=SMALL?50:35, FINAL=SMALL?Math.max(60,FINAL0):FINAL0, KC=Math.max(SMALL?40:20,2*T);
  const C={};TH.forEach(t=>C[t]=new Map());
  const key=ix=>ix.slice().sort((a,b)=>a-b).join(',');
  let M=c=>c.recs.reduce((a,r)=>a+r.f,0)/Math.max(1,c.recs.length), DT=15, curve=null, covSeeds=null, covAdd=0;
  let phase='',done=0,tot=1; const tick=k=>{done+=k;onProg(done,tot,phase)};
  const CPFX=(env.build||'x')+'|'+j.region+'|'+j.from+'|'+(j.shb!=null?'shb'+Math.round(j.shb*1000)+'|':''); const CACHE=await env.cacheLoad(CPFX); const dirty=new Set();
  const tkey=(th,ix)=>th+'|'+ix.map(i=>specKey(R[i].spec)).sort().join(',');
  async function ens(th,ix,n){const k=key(ix);let c=C[th].get(k);
    if(!c){const sx=ix.slice().sort((a,b)=>specKey(R[a].spec)<specKey(R[b].spec)?-1:1);c={ix:ix.slice().sort((a,b)=>a-b),sx,th,recs:[],tk:tkey(th,ix)};const old=CACHE.get(c.tk);if(old)c.recs=old.map(unpackRec);C[th].set(k,c)}
    c.p=(c.p||Promise.resolve()).then(async()=>{const need=n-c.recs.length;if(need>0){const got=[];await env.run(c.sx.map(i=>R[i].spec),th,j.from,need,j.region,r=>{got.push(...r);tick(r.length)},SEED(th,j.from)+c.recs.length);c.recs.push(...got);dirty.add(c);}});
    await c.p;return c}
  const flush=async()=>{const e=[...dirty].map(c=>[c.tk,c.recs.map(packRec)]);dirty.clear();await env.cachePut(CPFX,e)};
  async function batch(name,jobs){phase=name;done=0;tot=jobs.reduce((a,[th,ix,n])=>{const c=C[th].get(key(ix));const have=c?c.recs.length:((CACHE.get(tkey(th,ix))||[]).length);return a+Math.max(0,n-have)},0)||1;onProg(0,tot,phase);await Promise.all(jobs.map(([th,ix,n])=>ens(th,ix,n)));await flush();}
  const numOk=ix=>new Set(ix.map(i=>R[i].num)).size===ix.length&&apartOk(ix.map(i=>R[i].spec.id))&&megaOk(ix.map(i=>R[i]));
  const all=()=>TH.flatMap(th=>[...C[th].values()]);
  const sig=sel=>sel.map(c=>c.th+':'+c.ix.join(',')).sort().join('|');
  try{
    phase='Bước 1/5: lấy dữ liệu biome';onProg(0,1,phase);
    const CV=await env.cov(R.map(r=>r.spec),j.from,j.region);
    if(CV&&CV.curve&&CV.curve[CV.curve.length-1]>0){curve=CV.curve;const cl=curve.length-1;M=c=>c.recs.reduce((a,r)=>a+curve[Math.max(0,Math.min(cl,r.f|0))],0)/Math.max(1,c.recs.length);DT=DTS;}
    phase='Bước 1/5: chấm điểm từng con';done=0;tot=N*TH.length*4;onProg(0,tot,phase);
    const solo={};TH.forEach(t=>solo[t]=new Array(N).fill(0));
    const soloNew=[];
    await Promise.all(TH.flatMap(th=>R.map(async(r,i)=>{const sk='S|'+th+'|'+specKey(r.spec),old=CACHE.get(sk);
      if(old&&old.length>=4){solo[th][i]=old.slice(0,4).reduce((a,y)=>a+y[0],0)/4;tick(4);return}
      const got=[];await env.run([r.spec,r.spec,r.spec],th,j.from,4,j.region,x=>{got.push(...x);tick(x.length)},SEED(th,j.from)+500000);
      solo[th][i]=got.reduce((a,y)=>a+y.f,0)/4;soloNew.push([sk,got.map(packRec)]);})));
    await env.cachePut(CPFX,soloNew);
    const statRank=R.map((_,i)=>i).sort((a,b)=>R[b].pow-R[a].pow);
    const jobs=[];
    for(const th of TH){const bySolo=R.map((_,i)=>i).sort((a,b)=>solo[th][b]-solo[th][a]);
      const cand=N<=14?bySolo:[...new Set([...bySolo.slice(0,9),...statRank.slice(0,9)])];
      for(const ix of kcombos(cand,3,numOk)) jobs.push([th,ix,SMALL?6:3]);}
    if(CV&&CV.mons&&CV.mons.length===N){try{covSeeds=covTop(CV,N,TH,numOk,KC);const seen=new Set(jobs.map(([th,ix])=>th+'|'+key(ix)));
      for(const th of TH)for(const ix of covSeeds[th]){const k=th+'|'+key(ix);if(!seen.has(k)){seen.add(k);jobs.push([th,ix,SMALL?6:3]);covAdd++;}}}catch(e){covSeeds=null}}
    await batch('Bước 2/5: thử các tổ hợp mạnh ở mỗi biome',jobs);
    const ref=[];for(const th of TH)[...C[th].values()].sort((a,b)=>M(b)-M(a)).slice(0,Math.min(30,Math.max(10,3*T))).forEach(c=>ref.push([th,c.ix,RF]));
    if(covSeeds)for(const th of TH)covSeeds[th].slice(0,SMALL?25:15).forEach(ix=>ref.push([th,ix,RF]));
    // đội gợi ý sẵn (vd. các đội đã biết là tốt): đưa thẳng vào vòng chạy kỹ
    if(Array.isArray(j.seeds))for(const s of j.seeds)if(s&&TH.includes(s.th)&&Array.isArray(s.ix)&&s.ix.length===3&&s.ix.every(i=>i>=0&&i<N)&&numOk(s.ix))ref.push([s.th,s.ix.slice().sort((a,b)=>a-b),RF]);
    await batch('Bước 3/5: chạy kỹ các đội tốt',ref.map(([th,ix])=>[th,ix,6]));
    {const keep=[];for(const th of TH){const mine=ref.filter(x=>x[0]===th).map(([t2,ix])=>C[th].get(key(ix))).filter(Boolean).sort((a,b)=>M(b)-M(a));mine.slice(0,Math.max(6,Math.ceil(mine.length/2))).forEach(c=>keep.push([th,c.ix,RF]));}
     await batch('Bước 3/5: chạy kỹ các đội tốt',keep);}
    const race=async label=>{let sel=[];for(let it=0;it<10;it++){sel=packTeams(all().filter(c=>c.recs.length>=RF),T,CAP,N,M);const need=sel.filter(c=>c.recs.length<FINAL);if(!need.length)break;await batch(label,need.map(c=>[c.th,c.ix,FINAL]));}return sel};
    let sel=await race('Bước 4/5: xếp đội và xác nhận');
    // Nếu còn thiếu đội: tạo thêm ứng viên chỉ từ các con chưa dùng (theo chạy thử và theo khả năng khắc biome), rồi xếp lại
    const fillUp=async()=>{for(let tries=0;tries<3&&sel.length<T;tries++){
      const used=new Set(sel.flatMap(c=>c.ix)),U=[...Array(N).keys()].filter(i=>!used.has(i)); if(U.length<3) break;
      const okU=ix=>numOk(ix)&&ix.every(i=>!used.has(i)); const fj=[],seen=new Set();
      const push=(th,ix,n)=>{const k=th+'|'+key(ix);if(!seen.has(k)){seen.add(k);fj.push([th,ix,n])}};
      for(const th of TH){const bs=U.slice().sort((a,b)=>solo[th][b]-solo[th][a]).slice(0,9);for(const ix of kcombos(bs,3,numOk))push(th,ix,3);}
      if(CV&&CV.mons&&CV.mons.length===N){try{const ct=covTop(CV,N,TH,okU,10);for(const th of TH)ct[th].forEach(ix=>push(th,ix,3));}catch(e){}}
      await batch('Bước 4/5: thêm đội từ các con còn lại',fj);
      const fr=[];for(const th of TH)[...C[th].values()].filter(c=>c.ix.every(i=>!used.has(i))).sort((a,b)=>M(b)-M(a)).slice(0,10).forEach(c=>fr.push([th,c.ix,RF]));
      await batch('Bước 4/5: chạy kỹ đội từ các con còn lại',fr);
      const before=sel.length; sel=await race('Bước 4/5: xếp lại và xác nhận'); if(sel.length<=before) break;}};
    await fillUp();
    for(let rnd=1;rnd<=4;rnd++){
      const nb=[],parent=new Map();
      // danh sách rất lớn: chỉ thử thay bằng các con mạnh nhất ở biome đó (theo chạy thử từng con) và mạnh nhất theo chỉ số
      const SWP={};if(N>150)for(const th of TH)SWP[th]=[...new Set([...R.map((_,i)=>i).sort((a,b)=>solo[th][b]-solo[th][a]).slice(0,100),...statRank.slice(0,50)])];
      for(const c of sel)for(let p=0;p<3;p++){const rest=c.ix.filter((_,q)=>q!==p);
        for(const i of (SWP[c.th]||R.keys())){if(c.ix.includes(i))continue;const ix=[...rest,i];if(!numOk(ix))continue;const k=key(ix);if(!C[c.th].has(k))nb.push([c.th,ix,SMALL?6:3]);const pk=c.th+'|'+k;if(!parent.has(pk)||parent.get(pk)<M(c))parent.set(pk,M(c));}}
      await batch('Bước 5/5: thử đổi từng thành viên (vòng '+rnd+')',nb);
      const prom=[];for(const [pk,pm] of parent){const [th,k]=pk.split('|');const c=C[th].get(k);if(c&&c.recs.length<RF&&M(c)>=pm-DT)prom.push([M(c)-pm,th,c.ix]);}
      prom.sort((a,b)=>b[0]-a[0]);
      await batch('Bước 5/5: chạy kỹ đội mới (vòng '+rnd+')',prom.slice(0,SMALL?40:80).map(([_,th,ix])=>[th,ix,RF]));
      const before=sig(sel); sel=await race('Bước 5/5: xếp lại và xác nhận (vòng '+rnd+')');
      await fillUp();
      if(sig(sel)===before) break;
    }
    if(SMALL){ // ít đội: chạy sâu 100 lần cho các đội dẫn đầu mỗi biome rồi chọn chính xác trong nhóm đã chạy sâu
      for(let it=0;it<3;it++){const deep=[];for(const th of TH)[...C[th].values()].filter(c=>c.recs.length>=RF).sort((a,b)=>M(b)-M(a)).slice(0,8).forEach(c=>{if(c.recs.length<100)deep.push([th,c.ix,100])});
        if(!deep.length)break;await batch('Bước 5/5: chạy sâu các đội dẫn đầu',deep);}
      const deepSel=packTeams(all().filter(c=>c.recs.length>=100),T,CAP,N,M);if(deepSel&&deepSel.length>=sel.length)sel=deepSel;}
    return {teams:sel.map(c=>({th:c.th,ix:c.ix,recs:c.recs,exp:curve?M(c)/1000:null,mean:c.recs.reduce((a,r)=>a+r.f,0)/Math.max(1,c.recs.length)})),T,N,tried:all().length,runs:FINAL,req:T,plan:PLAN,obj:curve?'geo':'floor',covAdd,curve};
  }catch(e){if(e==='cancelled'||(env.cancelled&&env.cancelled())) return {cancelled:true}; throw e;}
}
const api={packExact,SEED,kcombos,APART,apartOk,megaOk,codeHash,packRec,unpackRec,specKey,moduleNames,patchCode:patchCodeX,covTop,packTeams,optimize};
if(typeof module!=='undefined'&&module.exports) module.exports=api; else root.UGCORE=api;
})(typeof self!=='undefined'?self:this);
