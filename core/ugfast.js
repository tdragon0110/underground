/* Bộ máy nhanh cho Underground: cùng công thức và cùng thứ tự tung xúc xắc với file game, bỏ phần giao diện/sự kiện.
   Mọi hằng số, chỉ số, chiêu đều hỏi thẳng file game; ugengine tự đối chiếu từng chuyến với bộ máy thật khi nạp, lệch là không dùng. */
function makeFast(PC,wildOf){
  'use strict';
  const G=PC.Game,C=PC.CONFIG,UG=C.UNDERGROUND,ST=PC.STATUS,MV=PC.MOVES,CH=PC.TYPE_CHART,SFX=C.STATUS_FX,FX=SFX.STAT,RES=C.STATUS_RESIST;
  const FOE=C.ENEMY_DAMAGE.trainer??1,THAW=C.THAW_CHANCE,PARA=C.FULL_PARA_CHANCE,SELF=C.CONFUSION_SELF_HIT,CRIT=C.CRIT_CHANCE,XCRIT=C.CRIT_MULT,STM=C.STATUS_MOVE_CHANCE,DITTO=132,MAXPAIR=1e5;
  let s=0;const R=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}; // mulberry32, giống Math.random có hạt giống của bộ máy thật
  const eff=(t,ts)=>{let v=1;for(const x of ts)v*=CH[t]?.[x]??1;return v}, clamp=v=>Math.min(C.TYPE_EFF_MAX,Math.max(C.TYPE_EFF_MIN,v));
  const wx={},weather=t=>wx[t]??=PC.WEATHER?.damageMult({name:UG.PLACE,scene:UG.SCENE,bg:'cave'},t)??1;
  // ---------- hồ sơ 1 con: chỉ số + chiêu dùng được ở đúng loài, cấp, hạng, thích/ghét, cấm chiêu ----------
  const all=[];let pairs=0;
  const move=(k,mon)=>{const m=MV[k],e=ST.MOVES[k];return {type:m.type,phys:m.cat==='phys',pow:G.movePower(k,mon),acc:G.moveAcc(k,mon),min:G.minPower(k),multi:C.MULTI_HIT[k],base:m.power||0,es:e&&e[0],ech:e&&Math.min(e[1],ST.capOf(k)),drain:C.DRAIN[k]||0,typeless:false}};
  const kits=new Map();function kitOf(mon){const key=mon.id+'|'+mon.level+'|'+(mon.ban||'');let K=kits.get(key);if(K)return K; // bộ chiêu: chỉ phụ thuộc loài, cấp, cấm chiêu
    const learn=G.learnOf(mon).filter(([lv,k])=>lv<=mon.level&&MV[k]),atks=learn.filter(([,k])=>!C.MOVE_BLACKLIST.includes(k)&&G.movePower(k,mon)>0).map(([,k])=>move(k,mon));let alt;
    if(atks.length)alt={...move('struggle'),typeless:true};else{const b=G.bestMoveAgainst(mon,[]);alt={...move(b.key,mon),pow:b.power,acc:b.acc}}
    K={types:G.DEX[mon.id].types,tk:G.DEX[mon.id].types.join(),atks,alt,by:new Map(),immune:['burn','poison','freeze','paralysis','sleep'].filter(x=>!ST.canGet({id:mon.id},x)),
      sts:learn.filter(([,k])=>!(G.movePower(k)>0)&&ST.MOVES[k]).map(([,k])=>({type:MV[k].type,s:ST.MOVES[k][0],ch:Math.min(MV[k].acc||ST.MOVES[k][1],ST.capOf(k))}))};kits.set(key,K);return K;}
  function profile(mon){const t=G.statsOf(mon),L=G.lvl(mon),p={mon,id:mon.id,kit:kitOf(mon),L,lf:2*L/5+2,atk:t.atk,def:t.def,spa:t.spa,spd:t.spd,spe:t.spe,max:G.maxHp(mon),need:mon.foe||G.capped(mon)?0:G.xpForNext(mon.level,mon),up:null,xp:0,vs:new Map(),forms:null};all.push(p);return p;}
  const form=(p,q)=>{if(p.id!==DITTO||q.id===DITTO)return p;let f=(p.forms||=new Map()).get(q.id);if(!f)p.forms.set(q.id,f=profile({...p.mon,id:q.id}));return f}; // Ditto biến thành đối thủ
  // ---------- p đánh q: hệ số theo hệ (dùng chung cho mọi đối thủ cùng hệ), rồi chiêu tốt nhất cho từng cặp ----------
  const UX={burn:1,poison:2,sleep:3,freeze:4},mul=(z,k)=>{const f=z&&FX[z];return f&&f[0]===k?f[1]:1};
  function typed(K,Q){const k=Q.tk;let ms=K.by.get(k);if(ms)return ms;
    const one=m=>{const stab=K.types.includes(m.type)?1.5:1,w=weather(m.type);return m.typeless?{m,e:1,x:1,ys:0}:{m,e:clamp(eff(m.type,Q.types)),x:stab*w,ys:m.acc/100*stab*w}},list=K.atks.map(one);
    ms={list,alt:one(K.alt),kill:list.filter(o=>o.e!==0).sort((a,b)=>b.m.acc-a.m.acc||b.m.pow-a.m.pow),sts:K.sts.filter(o=>eff(o.type,Q.types)!==0)};K.by.set(k,ms);return ms;}
  function pair(p0,q){let v=p0.vs.get(q);if(v)return v;if(++pairs>MAXPAIR){pairs=0;for(const p of all)p.vs.clear()}
    const p=form(p0,q);v={p,q,ms:typed(p.kit,q.kit),sts:typed(p0.kit,q.kit).sts,gap:C.LEVEL_GAP**(p.L-q.L),c0:null,c:null,score:NaN};p0.vs.set(q,v);return v;}
  const raw=(v,o,pow,us,xs)=>{const p=v.p,q=v.q,ph=o.m.phys;return (p.lf*pow*(ph?p.atk*mul(us,'atk'):p.spa*mul(us,'spa'))/(ph?q.def*mul(xs,'def'):q.spd*mul(xs,'spd'))/50+2)*o.x*o.e*v.gap};
  const sure=(d,ally)=>{const x=Math.max(1,Math.floor(d*1*.85));return ally?x:Math.max(1,Math.round(x*FOE))}; // sát thương chắc chắn gây được
  function facts(v,us,xs){const i=(UX[us]||0)*5+(UX[xs]||0);let c=i?v.c&&v.c.get(i):v.c0;if(c)return c;
    const p=v.p,q=v.q,at=p.atk*mul(us,'atk'),sa=p.spa*mul(us,'spa'),df=Math.max(1,q.def*mul(xs,'def')),sd=Math.max(1,q.spd*mul(xs,'spd'));let top=0,o=v.ms.alt;
    for(const y of v.ms.list){const m=y.m,d=(p.lf*m.pow*(m.phys?at:sa)/(m.phys?df:sd)/50+2)*y.ys*y.e;if(d>top){top=d;o=y}}
    c={o,b:raw(v,o,o.m.pow,us,xs),k:-1};if(i)(v.c||=new Map()).set(i,c);else v.c0=c;return c;} // o: chiêu mạnh nhất, b: sát thương gốc, k: máu tối đa có thể kết liễu chắc chắn (tính khi cần)
  function score(a,b){ // log2(số lượt b hạ a / số lượt a hạ b) khi không có trạng thái: game dùng để chọn con ra sân
    const f=(p,q)=>{const c=facts(pair(p,q),null,null),m=c.o.m,e=m.pow<=0?0:c.o.e;return e?Math.max(1,q.max/(Math.max(1,Math.floor(c.b*1*.925))*(m.acc??100)/100)):1e3};
    return Math.log2(f(b,a)/f(a,b));}
  // ---------- trạng thái ----------
  const canGet=(x,z)=>z==='confusion'?!x.conf:!x.st&&!x.t.kit.immune.includes(z), resist=(x,z)=>RES.ON.includes(z)?Math.max(RES.FLOOR,RES.STEP**x.sr):1;
  function inflict(x,z){if(z==='confusion')x.conf=2+Math.floor(R()*4);else{x.st=z;x.bit=0;if(z==='sleep')x.sleep=1+Math.floor(R()*3)}if(RES.ON.includes(z))x.sr++}
  function attack(u,x,ally,B){const v=pair(u.t,x.t),c=facts(v,u.st,x.st);let o=c.o,b=c.b;if(c.k<0){c.k=0;for(const y of v.ms.kill)c.k=Math.max(c.k,sure(raw(v,y,y.m.min,u.st,x.st),ally))}
    const kill=x.hp<=c.k;
    if(kill){for(o of v.ms.kill)if(sure(raw(v,o,o.m.min,u.st,x.st),ally)>=x.hp)break;b=raw(v,o,o.m.pow,u.st,x.st)} // có chiêu chắc chắn hạ gục: chọn chiêu chính xác nhất
    else{let z=null;for(const y of v.sts)if(canGet(x,y.s))z=y;
      if(z&&(R()<STM||o.m.typeless)){if(R()*100<z.ch*resist(x,z.s)){inflict(x,z.s);B.calm=0}return}}
    const m=o.m;if(m.pow<=0)return;
    if(u.sure)u.sure=false;else if(R()*100>m.acc){u.sure=true;return} // đã trượt thì đòn sau chắc chắn trúng
    if(o.e===0)return;
    const hp=x.hp,hit=w=>{const k=R()<CRIT,d=Math.max(1,Math.floor(w*(k?XCRIT:1)*(.85+R()*.15)));return ally?d:Math.max(1,Math.round(d*FOE))};let d=0;
    if(m.multi==null||m.typeless)d=hit(b);
    else{let P=m.multi;if(!Array.isArray(P)){let n=P;if(n==='2-5'){n=2;for(let r=R(),i=0;i<C.MULTI_HIT_ODDS.length&&(r-=C.MULTI_HIT_ODDS[i])>0;i++)n=i+3}P=Array(n).fill(m.base)}
      for(const h of P.map(w=>hit(raw(v,o,w,u.st,x.st)))){if(d>=hp)break;d+=h}}
    B.calm=0;x.hp=Math.max(0,hp-d);if(m.drain&&u.hp>0)u.hp+=Math.max(0,Math.min(u.t.max-u.hp,Math.max(1,Math.ceil(u.t.max*m.drain))));
    if(x.hp>0){if(x.st==='freeze'&&m.type==='fire')x.st=null;
      if(m.es){const z=m.es==='tri'?['burn','paralysis','freeze'][Math.floor(R()*3)]:m.es;if(R()*100<m.ech*resist(x,z)&&canGet(x,z))inflict(x,z)}}}
  function stuck(u,B){ // trước lượt: trả về true nếu mất lượt
    if(u.st==='sleep'){if(u.sleep>0){u.sleep--;return true}u.st=null}
    else if(u.st==='freeze'){if(R()>=THAW)return true;u.st=null}
    else if(u.st==='paralysis'){u.bit++;if(R()<PARA)return true}
    if(u.conf&&--u.conf>0&&R()<SELF){const p=u.t;B.calm=0;u.hp=Math.max(0,u.hp-Math.max(1,Math.floor(p.lf*40*p.atk/p.def/50+2)));return true}
    return false;}
  function after(u,B){ // sau lượt: hết tê liệt, mất máu do bỏng/độc
    if(u.st==='paralysis'){if(u.bit>=SFX.PARA_TURNS){u.st=null;u.bit=0}}
    else if(u.st==='burn'||u.st==='poison'){B.calm=0;u.hp=Math.max(0,u.hp-Math.max(1,Math.floor(u.t.max/8)));u.bit++;if(SFX.DOT_TURNS&&u.bit>=SFX.DOT_TURNS&&u.hp>0){u.st=null;u.bit=0}}}
  // ---------- đường hầm của 1 hạt giống: tạo dần theo tầng, dùng chung cho mọi đội ----------
  const foes=new Map(),plans=new Map(),FR=UG.FOE_RANKS,EX=UG.EXTRA_FIGHTS,XP=C.XP_LOW,REF=C.XP_BASE_REF;
  function foeOf(id,f,rank,mult){const L=Math.min(100,Math.round(UG.LV0+(f-1)*UG.STEP)),k=id+'|'+L+'|'+rank+'|'+mult;let p=foes.get(k);if(p)return p;
    const m={uid:'f',id,level:L,xp:0,shiny:false,foe:true,hpMult:1};if(rank)m.rank=rank;if(mult>1)m.statMult=mult;p=profile(m);
    p.xp=(XP&&L<XP.BELOW?1+(XP.MAX-1)*Math.min(1,(XP.BELOW-L)/(XP.BELOW-2)):1)*G.levelXp(L)/C.XP_WINS_PER_LEVEL*Math.sqrt((PC.BASE_EXP[id]||REF)/REF)*1.5;foes.set(k,p);return p;}
  const d1=UG.DEEP_FROM||1/0,d2=Math.max(d1,UG.DEEP2_FROM||1/0),top=Math.ceil((100-UG.LV0)/UG.STEP)+1,ov=UG.DEEP_OVER??UG.OVER;
  const multOf=f=>FR?1+Math.max(0,f-(FR.FROM+UG.RANK_MAX*FR.EVERY))*(FR.AFTER||0):1+Math.max(0,Math.min(f,d1)-top)*UG.OVER+Math.max(0,Math.min(f,d2)-d1)*ov+Math.max(0,f-d2)*(UG.DEEP2_OVER??ov);
  function grow(P){const keep=s;s=P.s;const f=P.f++,N=P.nodes,mult=multOf(f),k=FR&&f>=FR.FROM?(f-FR.FROM)/FR.EVERY:-1,hi=k<0?0:Math.min(UG.RANK_MAX,Math.floor(k)+1),pick=l=>l[Math.floor(R()*l.length)];
    const rank=()=>k<0?0:k>=UG.RANK_MAX||R()<k%1?hi:hi-1, wild=()=>{const id=pick(P.wild);N.push({f,p:foeOf(id,f,rank(),mult),guard:false})};wild();
    const x=EX&&f>EX.FROM?EX.MAX*Math.min(1,(f-EX.FROM)/(EX.TO-EX.FROM)):0;for(let i=0,n=Math.floor(x)+(x%1&&R()<x%1?1:0);i<n;i++)wild();
    if(R()<UG.CAMP)N.push({f,p:null,guard:false});
    if(UG.GUARD_EVERY&&f%UG.GUARD_EVERY===0){N.push({f,p:null,guard:false});N.push({f,p:foeOf(pick(P.guard),f,hi,mult*UG.GUARD_MULT),guard:true})}
    P.s=s;s=keep;}
  function planOf(theme,from,seed){const k=theme+'|'+from+'|'+seed;let P=plans.get(k);if(!P){if(plans.size>900)plans.clear();plans.set(k,P={nodes:[],f:from,s:seed>>>0,...wildOf(theme)})}return P}
  const shuffle=l=>{for(let i=l.length-1;i>0;i--){const j=Math.floor(R()*(i+1)),x=l[i];l[i]=l[j];l[j]=x}};
  // ---------- 1 chuyến thám hiểm ----------
  function trip(team,theme,from,seed,fight,coin){const P=planOf(theme,from,seed),N=P.nodes;s=fight>>>0;
    const mons=team.map(t=>({t,hp:t.max,xp:0,st:null,sleep:0,bit:0,conf:0,sr:0,sure:false})),order=[...mons];let road=[...mons],node=0,floors=from-1,guards=0,steps=0;
    const at=i=>{while(i>=N.length&&P.f<=UG.FLOORS)grow(P);return N[i]}, alive=()=>mons.some(m=>m.hp>0);
    // thắng 1 trận: tung thử xu casino; con chưa đủ cấp được cộng XP và lên cấp
    const win=(foe,cur)=>{for(const m of road)if(m.t.need){m.xp+=Math.round(foe.t.xp*(m===cur?C.XP_ACTIVE_BONUS:1));const t0=m.t;
        while(m.t.need&&m.xp>=m.t.need){m.xp-=m.t.need;m.t=m.t.up||=profile({...m.t.mon,level:m.t.mon.level+1})}if(!m.t.need)m.xp=0;if(m.t!==t0&&m.hp>0)m.hp+=m.t.max-t0.max}
      if(coin!=null&&R()<coin)R()};
    for(let nd;nd=at(node);){shuffle(order);shuffle(road);steps++;
      if(!nd.p){road=[...order];for(const m of mons){m.hp=m.t.max;m.st=null;m.conf=0}} // lều trại: hồi đầy
      else{R();const foe={t:nd.p,hp:nd.p.max,xp:0,st:null,sleep:0,bit:0,conf:0,sr:0,sure:false},B={calm:0};let cur=null,turn=0,lose=false,q;
        const sc=road.map(m=>{m.conf=0;m.sr=0;const v=pair(m.t,foe.t);return v.score===v.score?v.score:v.score=score(m.t,foe.t)});
        const best=()=>{let b=null,z=-1/0;for(let i=0;i<road.length;i++){const m=road[i],x=sc[i]+(m===cur?.1:0);if(m.hp>0&&x>z){z=x;b=m}}return b};
        const line=()=>{const a=cur.t.spe*(cur.st==='paralysis'?.25:1)-foe.t.spe*(foe.st==='paralysis'?.25:1);return (a||R()-.5)<0?[foe,cur]:[cur,foe]};
        for(cur=best(),q=line();;){steps++;const b=best();
          if(b!==cur){cur.conf=0;q=q.filter(x=>x===foe);cur=b;continue} // đổi người ra sân: mất 1 lượt
          let u;do{if(!q.length){turn++;if(++B.calm>C.STALL_ROUNDS||turn>C.MAX_ROUNDS)break;q=line()}u=q.shift()}while(u.hp<=0);
          if(!q.length&&!u||B.calm>C.STALL_ROUNDS||turn>C.MAX_ROUNDS){let h=0,M=0;for(const m of road)if(m.hp>0){h+=m.hp;M+=m.t.max}if(h/M>foe.hp/foe.t.max)win(foe,cur);break} // bế tắc: ai còn nhiều máu hơn thì qua
          const ally=u===cur,x=ally?foe:cur;
          if(!stuck(u,B)){R();attack(u,x,ally,B)}
          if(foe.hp>0&&u.hp>0&&(ally||alive()))after(u,B);
          if(foe.hp<=0){win(foe,cur);break}
          if(!alive()){lose=true;break}}
        if(lose)return {f:floors,lost:nd.guard?'guard':'wild',g:guards,steps};
        if(nd.guard)guards++;}
      node++;const n=at(node);floors=Math.max(floors,(n?n.f:UG.FLOORS+1)-1);}
    return {f:UG.FLOORS,lost:null,g:guards,steps};}
  // phần máu kỳ vọng con p mất để hạ từng đối thủ của biome ở tầng f (đối thủ hạng cao nhất): dùng để chấm nhanh đội
  const losses=(p,theme,f)=>{const W=wildOf(theme),one=(id,x)=>Math.pow(2,-score(p,foeOf(id,f,UG.RANK_MAX||0,x)));return {wild:W.wild.map(id=>one(id,1)),guard:W.guard.map(id=>one(id,UG.GUARD_MULT))}};
  return {profile,trip,losses};
}
if(typeof module!=='undefined'&&module.exports)module.exports=makeFast;
