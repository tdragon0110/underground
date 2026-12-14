/* Dữ liệu đối đầu biome + đường Géode suprême kỳ vọng (chạy bên trong bộ máy game). Dùng chung cho web và app. */
function covData(specs,from){
  const UG=PC.CONFIG.UNDERGROUND, chart=PC.TYPE_CHART||{};
  const done=ST.REGIONS.filter(v=>v.dex&&!v.follows&&G.regionDone(v.key));
  const xt=Math.max(151,...done.map(v=>v.dex[1]));
  const descOf=(id,m)=>{const st=G.statsOf(m),mv=G.mainMove(m),dx=G.DEX[id]||{};return {types:dx.types||[],hp:G.maxHp(m),atk:st.atk,def:st.def,spa:st.spa,spd:st.spd,mt:mv.type,cat:mv.cat,pow:mv.power||80};};
  const foeOf=id=>descOf(id,G.makeMon(id,100,{}));
  const foes={};
  for(const th of UG.THEMES){const T=th.types;
    const wild=Object.values(G.DEX).filter(q=>q.id>=1&&q.id<=xt&&!q.legendary&&!q.mythical&&!q.baby&&!q.unique&&q.types.some(k=>T.includes(k))&&!(PC.EVOLUTIONS[q.id]||[]).some(e=>e.to<=xt&&G.DEX[e.to])).map(q=>q.id);
    foes[th.key]={wild:wild.map(foeOf),guard:U.guardsOf(th.key).map(foeOf)};}
  const mons=specs.map(sp=>descOf(sp.id,buildMon(sp,false)));
  let curve=null;
  try{const L=UG.LOOT,rows=L.ITEMS||[],g4=rows.find(r=>r.id==='geode4');
    if(g4){const B=L.BANDS,band=f=>{let b=0;for(let k=0;k<B.length;k++)if(f>=B[k])b=k;return b};
      const tot=(b,g)=>rows.reduce((a,r)=>a+((r.w[b]>0&&(!g||r.guard))?r.w[b]:0),0);
      const vs=(UG.LOOT_MULT||1)*((UG.START_BONUS||{})[from]||1);
      const Rw=(L.WALL_ROLLS||2)*vs,Rg=(L.GUARD_ROLLS||2)*vs,GE=UG.GUARD_EVERY||10,MAX=UG.FLOORS||1000;
      curve=new Array(MAX+1).fill(0);
      for(let f=1;f<=MAX;f++){const b=band(f);let v=0;if(f>=from&&g4.w[b]>0){v=Rw*g4.w[b]/tot(b,false);if(f%GE===0)v+=Rg*g4.w[b]/tot(b,true);}curve[f]=curve[f-1]+v*1000;}}
  }catch(e){curve=null}
  return {foes,mons,chart,curve};
}
