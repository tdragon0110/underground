#!/usr/bin/env node
// ugopt — xếp đội Underground bằng dòng lệnh, chạy offline, cùng thuật toán với web/app.
const fs=require('fs'),path=require('path'),os=require('os'),CORE=require('../core/ugcore.js'),startPool=require('./pool.js');
const A={};for(let i=2;i<process.argv.length;i++){const a=process.argv[i];if(a.startsWith('--')){const v=process.argv[i+1];A[a.slice(2)]=v&&!v.startsWith('--')?(i++,v):'1'}}
const VI={flooded:'Flooded',volcanic:'Volcanic',crystal:'Crystal',dark:'Dark',ancient:'Ancient',galleries:'Tunnels (Galleries)'};
if(A.help||!A.bundle||!A.roster){console.log(`Cách dùng: node ugopt.js --bundle <app.*.js> --roster <danh sách xuất từ web .json> [tùy chọn]
  --plan flooded:1,tunnels:1   số đội từng biome (bỏ trống = tự chọn)   --teams 10 --cap 3   số đội, tối đa mỗi biome
  --from 150   tầng bắt đầu        --runs 200   số chuyến xác nhận mỗi đội      --shiny 16   bản shiny mạnh hơn N%
  --night      gửi đội lúc 20h–8h  --region kalos   vùng đã mở                  --minrank 0  bỏ con dưới rank này
  --threads N  số luồng            --out ketqua.json   lưu kết quả              --seeds teams.json   đội gợi ý sẵn
Biome: flooded, volcanic, crystal, dark, ancient, galleries (= tunnels)`);process.exit(A.help?0:1)}
(async()=>{
  const t0=Date.now(),sec=()=>Math.round((Date.now()-t0)/1000),from=+A.from||150,cfg={region:A.region||'kalos',shb:(A.shiny==null?16:+A.shiny)/100,night:!!A.night,from};
  const pool=startPool(path.resolve(A.bundle),Math.max(1,+A.threads||os.cpus().length)),meta=await pool.ready.then(()=>pool.call({op:'meta',...cfg})),sp=Object.fromEntries(meta.species.map(s=>[s.id,s]));
  const file=JSON.parse(fs.readFileSync(A.roster,'utf8')),list=(Array.isArray(file)?file:file.roster||Object.values(file)[0]).filter(m=>m.pick!==false&&(m.rank|0)>=(+A.minrank||0)&&sp[m.id]);
  const R=list.map(m=>CORE.entry(m,sp[m.id],CORE.nameOf(sp[m.id])+(m.shiny?'✨':'')+(m.rank<5?` R${m.rank|0}`:'')+(m.level<100?` Lv${m.level}`:'')));
  const plan=A.plan&&Object.fromEntries(A.plan.split(',').map(p=>{const [th,c]=p.toLowerCase().split(':');return [th.trim().replace(/^tunnels?$/,'galleries'),+c||1]}));
  const seeds=A.seeds?JSON.parse(fs.readFileSync(A.seeds,'utf8')).map(t=>{const used=new Set();return {th:t.th,ix:t.mons.map(([id,sh])=>{const i=R.findIndex((r,k)=>!used.has(k)&&r.spec.id===id&&r.spec.shiny===!!sh);used.add(i);return i})}}).filter(t=>!t.ix.includes(-1)):[];
  console.log(`${pool.alive()} luồng · ${R.length} Pokémon · từ tầng ${from} · ${cfg.night?'đêm':'ngày'} · shiny +${Math.round(cfg.shb*100)}%`);
  let ph='';const res=await CORE.optimize({roster:R,themes:meta.themes.map(t=>t.key),teams:+A.teams||10,cap:+A.cap||3,plan,from,runs:+A.runs||200,seeds},pool.env(cfg),(d,t,l)=>{if(l!==ph){ph=l;console.log(`  [${sec()}s] ${l}: ${t} chuyến`)}});
  console.log(`\nKết quả (${sec()} giây, đã thử ${res.tried} đội${res.fast?'':', dùng bộ máy thật của game'}):`);
  for(const t of res.teams)console.log(`  ${VI[t.th].padEnd(20)} ${t.ix.map(i=>R[i].label).join(' + ').padEnd(58)} ${t.exp!=null?`${t.exp.toFixed(3)} ±${(1.96*t.se).toFixed(3)} géode/chuyến`:''}  ~${Math.round(t.mean)} tầng`);
  if(res.obj==='geo')console.log(`  Tổng ≈ ${res.teams.reduce((a,t)=>a+t.exp,0).toFixed(2)} Géode suprême cho ${res.teams.length} chuyến (kiểm ${res.runs} chuyến mới mỗi đội)`);
  if(A.out){const L=await pool.call({op:'loot',...cfg});fs.writeFileSync(A.out,JSON.stringify({...cfg,tried:res.tried,runs:res.runs,teams:res.teams.map(t=>({...t,mons:t.ix.map(i=>R[i].spec),members:t.ix.map(i=>R[i].label),loot:CORE.lootAvg(t.recs,L)}))}))}
  pool.close();process.exit(0);
})().catch(e=>{console.error('Lỗi:',e.message||e);process.exit(1)});
