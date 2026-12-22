/* Bộ máy Underground chạy trong luồng phụ, dùng chung cho web và app: nhận PC (các module của file game) và trả lời từng yêu cầu.
   run: mô phỏng chuyến · check: đối chiếu bộ máy nhanh · cov: khả năng khắc biome · loot: đồ rơi kỳ vọng theo tầng · info: chỉ số/chiêu của 1 con · guards: Gardien · meta: danh sách loài, biome… */
function makeEngine(PC,rng,makeFast,mods){
  'use strict';
  // gắn thẳng các module lên PC để khỏi tra qua lớp trung gian (nhanh hơn, kết quả không đổi)
  {const proto=Object.getPrototypeOf(PC);for(const k of mods||[])if(proto&&proto[k]!==undefined)try{Object.defineProperty(PC,k,{value:proto[k],writable:true,configurable:true,enumerable:true})}catch(e){}}
  const G=PC.Game,U=PC.Underground,ST=PC.STORY,C=PC.CONFIG,UG=C.UNDERGROUND,SHINY=C.SHINY_STAT_BONUS,DEXON=C.SHINY_DEX;G.reset();
  // hạt giống trận tách khỏi hạt giống đường hầm: mọi đội cùng hạt giống gặp đúng cùng đối thủ
  const fightSeed=x=>{let t=Math.imul((x^0x9E3779B9)>>>0,0x85EBCA6B);t^=t>>>13;t=Math.imul(t,0xC2B2AE35);return (t^t>>>16)>>>0};
  let pendFight=null;{const A=PC.Adventure,en=A.ensure;A.ensure=function(){const r=en.apply(this,arguments);if(pendFight!=null){rng.set(pendFight);pendFight=null}return r}}
  const regs=ST.REGIONS.filter(r=>r.dex&&!r.follows);
  let cfg='',region=null;
  function setup(m){ // vùng đã mở, thưởng shiny, ngày/đêm: đổi thì mới tính lại
    if(m.region&&m.region!==region){region=m.region;let i=regs.findIndex(r=>r.key===region);if(i<0)i=regs.length-1;
      const unlocked=Math.max(...regs.slice(0,i+1).flatMap(r=>ST.chaptersOf(r.key)))+1,badges=ST.CHAPTERS.slice(0,unlocked).flatMap(c=>c.steps.filter(x=>x.kind==='gym'&&x.badge).map(x=>x.badge));
      G.S.adv={unlocked,badges,chapter:Math.min(unlocked,ST.CHAPTERS.length-1)};}
    const k=[region,m.shb,!!m.night].join('|');if(k===cfg)return;cfg=k;
    C.SHINY_DEX=m.shb!=null?{...DEXON,ON:false}:DEXON;C.SHINY_STAT_BONUS=m.shb!=null?+m.shb:SHINY;
    PC.DAYTIME.force(m.night?'night':'day');profiles.clear();wilds={};try{fast=makeFast(PC,wildOf)}catch(e){fast=null;engine.why=String(e&&e.stack||e)}
  }
  function buildMon(sp,add){const m=G.makeMon(sp.id,Math.max(1,Math.min(100,sp.level|0||100)),{shiny:!!sp.shiny});if(sp.rank>0)m.rank=Math.min(5,sp.rank|0);
    const hate=sp.hate||null,like=sp.like&&sp.like!==hate?sp.like:null;if(like||hate)m.taste={h:hate,up:like?{[like]:PC.TASTES.finv(0.2)}:{},sw:{},n:1};
    if(sp.ban&&sp.ban.length)m.ban=[...sp.ban];if(add)G.S.mons.push(m);return m;}
  // Pokémon hoang dã + Gardien của 1 biome (đúng bộ lọc của game)
  let wilds={};
  function wildOf(th){if(wilds[th])return wilds[th];const T=U.themeOf(th).types,top=Math.max(151,...regs.filter(r=>G.regionDone(r.key)).map(r=>r.dex[1]));
    const wild=Object.values(G.DEX).filter(q=>q.id>=1&&q.id<=top&&!q.legendary&&!q.mythical&&!q.baby&&!q.unique&&q.types.some(k=>T.includes(k))&&!(PC.EVOLUTIONS[q.id]||[]).some(e=>e.to<=top&&G.DEX[e.to])).map(q=>q.id);
    return wilds[th]={wild,guard:U.guardsOf(th)};}
  // ---- 1 chuyến bằng bộ máy thật của game ----
  async function real(team,theme,from,seed){G.S.mons.length=0;G.S.team=[];const mons=team.map(sp=>buildMon(sp,true));
    rng.set(seed);pendFight=fightSeed(seed);
    const r=await U.simulate(mons,U.themeOf(theme),from,null);pendFight=null;const L=U.lootSum({res:{loot:r.loot}},r.floors,r.loot);
    return {f:r.floors,lost:r.lost||null,g:r.guards||0,m:L.money||0,s:L.shards||0,geo:[0,1,2,3,4].map(i=>L.geodes[i]||0),steps:r.steps};}
  // ---- bộ máy nhanh: nơi gọi chỉ yêu cầu (fast:true) sau khi check() khớp 100% với bộ máy thật ----
  let fast=null;const profiles=new Map();
  const coins=()=>C.CASINOS.some(c=>c.regions.includes(ST.regionOf(G.S.adv.chapter)?.key)&&G.S.adv.badges.includes(c.after))?C.COINS.trainerChance:null;
  const profOf=sp=>{const k=JSON.stringify([sp.id,sp.level,sp.rank,!!sp.shiny,sp.like,sp.hate,sp.ban]);let p=profiles.get(k);if(!p)profiles.set(k,p=fast.profile(buildMon(sp)));return p};
  const quick=(team,theme,from,seed)=>fast.trip(team.map(profOf),theme,from,seed,fightSeed(seed),coins());
  async function check(m){ // vài đội mẫu ở cả 6 biome, 2 mốc tầng: từng chuyến phải giống hệt (tầng, Gardien, lý do thua, số lượt)
    if(!fast)return false;
    try{const ids=Object.values(G.DEX).filter(q=>q.id<1e5&&Object.values(q.stats).reduce((a,b)=>a+b,0)>=440).map(q=>q.id),N=m.n||18;
      const extra=m.specs||[];
      for(let i=0;i<N;i++){const sp=k=>{const h=fightSeed(i*31+k*7+(m.salt||0));if(extra.length&&(i&1))return extra[h%extra.length];return {id:ids[h%ids.length],level:100,rank:h>>>8&3?5:3,shiny:!!(h&1),like:h&2?'atk':'spa',hate:h&2?'spa':'atk'}};
        const team=[sp(0),sp(1),sp(2)],th=UG.THEMES[i%UG.THEMES.length].key,from=i%5===4?1:150,seed=770000+i;
        const b=quick(team,th,from,seed);let a;const bad=async()=>{a=await real(team,th,from,seed);return ['f','g','lost','steps'].some(k=>a[k]!==b[k])};
        if(await bad()&&await bad()){engine.why={team,th,from,seed,a,b};return false}} // khác công thức thì lần nào cũng lệch; lệch 1 lần là trục trặc thoáng qua của trình duyệt
      return true;}catch(e){engine.why=String(e&&e.stack||e);return false}}
  // teams × n hạt giống liên tiếp từ seed → mỗi chuyến 1 số (tầng dừng, số âm = thua Gardien)
  async function run(m){const q=m.fast&&fast,coin=coins(),rec=r=>r.lost==='guard'?-r.f:r.f,P=q&&m.teams.map(t=>t.map(profOf)),out=m.teams.map(()=>[]);
    for(let i=0;i<m.n;i++){const seed=(m.seed+i)>>>0,fs=fightSeed(seed);for(let k=0;k<out.length;k++)out[k].push(rec(P?fast.trip(P[k],m.theme,m.from,seed,fs,coin):await real(m.teams[k],m.theme,m.from,seed)))}return out;}
  function info(sp){const m=buildMon(sp),mv=G.mainMove(m),seen=new Set();
    return {stats:{...G.statsOf(m),hp:G.maxHp(m)},move:{k:mv.key,type:mv.type,cat:mv.cat,pow:mv.power},
      learn:(G.DEX[sp.id].learnAll||[]).filter(([lv,k])=>lv<=m.level&&PC.MOVES[k]&&G.movePower(k)>0&&!seen.has(k)&&seen.add(k)).map(([lv,k])=>({k,lv,type:PC.MOVES[k].type,cat:PC.MOVES[k].cat,pow:G.movePower(k)}))};}
  // cho bước chọn ứng viên: phần máu mỗi con mất trước từng đối thủ của từng biome (ở tầng 300) + đường Géode suprême kỳ vọng ×1000
  const cov=m=>({curve:loot(m.from||1).geo[4].map(x=>x*1000),loss:Object.fromEntries(UG.THEMES.map(t=>[t.key,m.specs.map(sp=>fast?fast.losses(profOf(sp),t.key,300):{wild:[1000/G.statTotal(buildMon(sp))],guard:[0]})]))});
  // đồ rơi kỳ vọng cộng dồn tới từng tầng (geo0…geo4, money, shards), tính từ bảng rơi đồ của game; curve = Géode suprême ×1000
  function loot(from){const L=UG.LOOT,mega=!!PC.Mega?.open?.(),rows=L.ITEMS.filter(r=>r.tier!==4||mega),band=f=>L.BANDS.reduce((b,x,k)=>f>=x?k:b,0),x=(UG.LOOT_MULT||1)*(+UG.START_BONUS?.[from]||1),o={geo:[[0],[0],[0],[0],[0]],money:[0],shards:[0]};
    for(let f=1;f<=UG.FLOORS;f++){const b=band(f),g=UG.GUARD_EVERY&&f%UG.GUARD_EVERY===0,add=[0,0,0,0,0,0,0];
      if(f>=from){add[5]=L.FIGHT[b]*x;if(g)add[6]=L.GUARD_SHARDS[b]*x;
        for(const G1 of g?[0,1]:[0]){const pool=rows.filter(r=>r.w[b]>0&&(!G1||r.guard)),tot=pool.reduce((a,r)=>a+r.w[b],0),n=(G1?L.GUARD_ROLLS:L.WALL_ROLLS)*x,k=G1?L.GUARD_MULT:1;
          for(const r of pool){const p=n*r.w[b]/tot;if(r.kind==='geode')add[r.tier]+=p;else if(r.kind==='money')add[5]+=p*L.MONEY[b]*k;else if(r.kind==='shards')add[6]+=p*L.SHARDS[b]*k}}}
      [...o.geo,o.money,o.shards].forEach((c,i)=>c.push(c[f-1]+add[i]));}
    return o;}
  const meta=()=>({species:PC.POKEDEX.map(x=>({id:x.id,key:x.key,fr:x.name,num:x.num??x.id,types:x.types,bst:Object.values(x.stats).reduce((a,b)=>a+b,0),leg:!!(x.legendary||x.mythical),mega:!!(PC.FORMS&&PC.FORMS.isMega&&PC.FORMS.isMega(x.id))})),
    themes:UG.THEMES,starts:[1,...UG.START_FLOORS],regions:regs.map(r=>r.key),floors:UG.FLOORS});
  const engine={why:null,quick,real,async op(m){setup(m);switch(m.op){case 'run':return run(m);case 'check':return check(m);case 'cov':return cov(m);case 'loot':return loot(m.from||1);case 'info':return info(m.spec);case 'guards':return U.guardsOf(m.theme);case 'meta':return meta()}throw new Error('op? '+m.op)}};
  return engine;
}
if(typeof module!=='undefined'&&module.exports)module.exports=makeEngine;
