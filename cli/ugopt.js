#!/usr/bin/env node
// ugopt — xếp đội Underground tối ưu, chạy offline trên máy bạn (cùng thuật toán với web).
// Ví dụ:  node ugopt.js --bundle app.4a1547283b.js --roster pc.json --plan flooded:1,galleries:1,crystal:1
//         node ugopt.js --bundle app.js --roster pc.json --teams 10 --cap 3 --runs 30 --validate 200
const fs=require('fs'),path=require('path'),os=require('os');
const {Worker}=require('worker_threads');
const CORE=require(path.join(__dirname,'..','core','ugcore.js'));
const A={};for(let i=2;i<process.argv.length;i++){const a=process.argv[i];if(a.startsWith('--')){const k=a.slice(2);const v=process.argv[i+1]&&!process.argv[i+1].startsWith('--')?process.argv[++i]:'1';A[k]=v}}
const USAGE=`Cách dùng:
  node ugopt.js --bundle <file game app.*.js> --roster <danh sách xuất từ web .json> [tùy chọn]
Tùy chọn:
  --plan flooded:1,galleries:1,crystal:1   số đội cho từng biome (bỏ trống = tự chọn biome)
  --teams 10 --cap 3                        số đội và tối đa mỗi biome khi tự chọn
  --from 150      tầng bắt đầu          --runs 30     số chuyến mỗi đội khi xếp
  --validate 200  kiểm lại đội cuối      --threads N   số luồng (mặc định: số nhân - 1)
  --region kalos  vùng đã mở             --minrank 0   bỏ con dưới rank này
  --cache ugcache.json   file lưu kết quả để lần sau chạy nhanh   --out ketqua.json
Biome: flooded, volcanic, crystal, dark, ancient, galleries (= Tunnels)`;
const readline=require('readline');
const SHB=A.shiny!=null&&A.shiny!==''?(+A.shiny)/100:null;   // --shiny 16 → bản shiny mạnh hơn 16%
const INTERACTIVE=!A.bundle||!A.roster;
let RL=null,rlClosed=false,waiter=null;const lines=[];
function initRL(){if(RL)return;RL=readline.createInterface({input:process.stdin});RL.on('line',l=>{if(waiter){const w=waiter;waiter=null;w(l)}else lines.push(l)});RL.on('close',()=>{rlClosed=true;if(waiter){const w=waiter;waiter=null;w('')}})}
const ask=q=>{initRL();process.stdout.write(q);return new Promise(res=>{if(lines.length)res(lines.shift().trim());else if(rlClosed)res('');else waiter=l=>res(String(l).trim())})};
const pause=async()=>{if(INTERACTIVE)await ask('\nNhấn Enter để đóng cửa sổ…')};
const exeDir=process.pkg?path.dirname(process.execPath):__dirname;
function findNewest(dirs,re){let best=null;for(const d of dirs){try{for(const f of fs.readdirSync(d)){if(re.test(f)){const p=path.join(d,f),t=fs.statSync(p).mtimeMs;if(!best||t>best.t)best={p,t}}}}catch(e){}}return best&&best.p}
function readClipboard(){try{return require('child_process').execSync('powershell -NoProfile -Command "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw"',{encoding:'utf8',maxBuffer:64<<20})}catch(e){return ''}}
async function interactiveSetup(){
  console.log('=== ugopt — xếp đội Underground (chạy offline trên máy bạn) ===\n');
  const dirs=[exeDir,process.cwd(),path.join(os.homedir(),'Downloads')];
  if(!A.bundle){A.bundle=findNewest(dirs,/^app\.[0-9a-f]+\.js$/i)||findNewest(dirs,/^app.*\.js$/i);
    if(!A.bundle){console.log('Không tìm thấy file game (app.xxxx.js) cạnh ugopt.exe hoặc trong thư mục Downloads.\nHãy lưu file game (như lần trước, Ctrl+S trên trang file game) vào cùng thư mục với ugopt.exe rồi mở lại.');await pause();process.exit(1)}
    console.log('File game: '+A.bundle);}
  if(!A.roster){const def=findNewest(dirs,/^pc.*\.json$/i);
    console.log('\nDanh sách Pokémon: trên web, tab 1 → bấm "Xuất danh sách" (danh sách được copy vào clipboard).');
    const a=await ask(def?`Nhấn Enter để dùng file ${path.basename(def)}, hoặc gõ c rồi Enter để lấy danh sách vừa copy: `:'Copy xong thì nhấn Enter ở đây: ');
    if(def&&a.toLowerCase()!=='c') A.roster=def;
    else{const txt=readClipboard();let ok=false;try{const o=JSON.parse(txt);ok=Array.isArray(o)||Array.isArray(o.roster)}catch(e){}
      if(!ok){console.log('Clipboard không có danh sách hợp lệ. Hãy bấm "Xuất danh sách" trên web rồi thử lại.');await pause();process.exit(1)}
      A.roster=path.join(exeDir,'pc.json');fs.writeFileSync(A.roster,txt);console.log('Đã lưu danh sách vào '+A.roster);}}
  if(!A.plan&&!A.teams){console.log('\nChọn biome. Ví dụ: flooded:1,tunnels:1,crystal:1');
    console.log('Biome: flooded, volcanic, crystal, dark, ancient, tunnels. Để trống = tự xếp 10 đội (tối đa 3 đội/biome).');
    const p=await ask('Biome: ');if(p)A.plan=p;}
  if(!A.cache)A.cache=path.join(exeDir,'ugcache.json');
  console.log('');
}
const TH_ALL=['flooded','volcanic','crystal','dark','ancient','galleries'],TH_VI={flooded:'Flooded',volcanic:'Volcanic',crystal:'Crystal',dark:'Dark',ancient:'Ancient',galleries:'Tunnels (Galleries)'};
const threads=Math.max(1,+A.threads||Math.max(1,os.cpus().length-1)),from=+A.from||150,runs=+A.runs||30,region=A.region||'kalos',validate=A.validate==null?200:+A.validate;
let cacheFile=null;
// ---- worker pool ----
const ws=[],idle=[],q=[],cb={};let seq=0;
function pump(){while(idle.length&&q.length){const w=idle.pop(),t=q.shift();cb[t.msg.id]=t;w.postMessage(t.msg)}}
function call(msg){return new Promise((res,rej)=>{msg.id=++seq;q.push({msg,res,rej});pump()})}
async function startPool(){await Promise.all(Array.from({length:threads},()=>new Promise((res,rej)=>{const w=new Worker(path.join(__dirname,'ugworker.js'),{workerData:{bundle:path.resolve(A.bundle),shb:SHB}});
  w.on('message',m=>{if(m.fail){rej(new Error(m.fail));return}if(m.ready){idle.push(w);res();pump();return}const t=cb[m.id];delete cb[m.id];idle.push(w);pump();m.err?t.rej(new Error(m.err)):t.res(m.r)});
  w.on('error',rej);ws.push(w)})))}
// ---- cache file ----
let CACHE={};
let dirty=false;const saveCache=()=>{if(dirty){fs.writeFileSync(cacheFile,JSON.stringify(CACHE));dirty=false}};
const env={build:null,cancelled:()=>false,
  run:async(team,theme,fr,n,reg,onRecs,seed0)=>{const ps=[];let off=0;for(let left=n;left>0;left-=2){const k=Math.min(2,left);const sd=seed0==null?null:seed0+off;off+=k;ps.push(call({op:'run',team,theme,from:fr,n:k,region:reg,seed:sd}).then(r=>{onRecs&&onRecs(r);return r}))}return (await Promise.all(ps)).flat()},
  cov:(specs,fr,reg)=>call({op:'cov',specs,from:fr,region:reg}).catch(()=>null),
  cacheLoad:async pre=>{const m=new Map();for(const k in CACHE)if(k.startsWith(pre))m.set(k.slice(pre.length),CACHE[k]);return m},
  cachePut:async(pre,entries)=>{for(const [k,v] of entries)CACHE[pre+k]=v;if(entries.length){dirty=true;saveCache()}}};
// ---- main ----
(async()=>{
  if(INTERACTIVE&&process.argv.includes('--help')){console.log(USAGE);process.exit(0)}
  if(INTERACTIVE)await interactiveSetup();
  cacheFile=A.cache||path.join(process.cwd(),'ugcache.json');try{CACHE=JSON.parse(fs.readFileSync(cacheFile,'utf8'))}catch(e){}
  env.build=CORE.codeHash(fs.readFileSync(A.bundle,'utf8'));
  const t0=Date.now();
  await startPool();const meta=await call({op:'meta'});const sp=Object.fromEntries(meta.species.map(s=>[s.id,s]));
  const rj=JSON.parse(fs.readFileSync(A.roster,'utf8'));let ros=(Array.isArray(rj)?rj:rj.roster||[]).filter(m=>m.pick!==false&&(m.rank|0)>=(+A.minrank||0)&&sp[m.id]);
  const name=id=>{const k=(sp[id]||{}).key||String(id);const t=s=>s.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');let m=k.match(/^(.+)-mega(?:-([xy]))?$/);if(m)return 'Mega '+t(m[1])+(m[2]?' '+m[2].toUpperCase():'');m=k.match(/^(.+)-primal$/);if(m)return 'Primal '+t(m[1]);return t(k)};
  const label=m=>name(m.id)+(m.shiny?'✨':'')+(m.rank<5?` R${m.rank}`:'')+((m.level|0)<100?` Lv${m.level}`:'');
  const specOf=m=>({id:m.id,level:m.level||100,rank:m.rank|0,shiny:!!m.shiny,like:m.like||null,hate:m.hate||null,ban:m.ban||[]});
  const R=ros.map(m=>{const s=sp[m.id];return {label:label(m),spec:specOf(m),num:s.num,mega:!!s.mega,pow:(s.bst||400)*(m.shiny?1.1:1)*(1+0.03*(m.rank||0))*((m.level||100)/100)}});
  let plan=null;if(A.plan){plan={};for(const p of A.plan.split(',')){const [th,c]=p.split(':');const k=th.trim().toLowerCase().replace('tunnels','galleries').replace('tunnel','galleries').replace('floor','flooded');plan[k]=+c||1}}
  const j={roster:R,themes:TH_ALL,teams:+A.teams||10,cap:+A.cap||3,plan,from,runs,region,shb:SHB};
  // --seeds tệp.json: [{th, mons:[[id,shiny],...]}] → các đội gợi ý sẵn
  if(A.seeds){try{const SD=JSON.parse(fs.readFileSync(A.seeds,'utf8'));j.seeds=[];for(const t of SD){const used=new Set(),ix=[];for(const [id,sh] of t.mons){const i=R.findIndex((r,k)=>!used.has(k)&&r.spec.id===id&&!!r.spec.shiny===!!sh);if(i<0)break;used.add(i);ix.push(i)}if(ix.length===3)j.seeds.push({th:t.th,ix});}console.log('Đội gợi ý sẵn: '+j.seeds.length);}catch(e){console.log('Không đọc được --seeds: '+e.message)}}
  console.log(`Nạp xong game (nhớ chỉ số: ${meta.memo?'có':'không'}) · ${threads} luồng · ${R.length} Pokémon · bắt đầu tầng ${from}`+(plan?` · ${Object.entries(plan).map(([k,v])=>TH_VI[k]+' '+v).join(', ')}`:` · ${j.teams} đội, tối đa ${j.cap}/biome`));
  let lastPh='',lastT=0;const res=await CORE.optimize(j,env,(d,t,ph)=>{const now=Date.now();if(ph!==lastPh||now-lastT>15000){process.stdout.write(`  [${Math.round((now-t0)/1000)}s] ${ph} ${d}/${t}\n`);lastPh=ph;lastT=now}});
  saveCache();
  let teams=res.teams.map(t=>({th:t.th,members:t.ix.map(i=>R[i].label),ix:t.ix,exp:t.exp,mean:t.mean,n:t.recs.length}));
  if(validate>0){process.stdout.write(`  Kiểm lại ${teams.length} đội × ${validate} chuyến mới…\n`);const cl=res.curve?res.curve.length-1:0;
    await Promise.all(teams.map(async t=>{const recs=await env.run(t.ix.map(i=>R[i].spec),t.th,from,validate,region,null,CORE.SEED(t.th,from)+700000);
      t.vMean=recs.reduce((a,r)=>a+r.f,0)/recs.length;t.vExp=res.curve?recs.reduce((a,r)=>a+res.curve[Math.max(0,Math.min(cl,r.f|0))],0)/recs.length/1000:null;t.vGeo=recs.reduce((a,r)=>a+(r.geo[4]||0),0)/recs.length;}));}
  teams.sort((a,b)=>(b.vExp??b.exp??0)-(a.vExp??a.exp??0));
  console.log(`\nKết quả (${Math.round((Date.now()-t0)/1000)} giây, đã thử ${res.tried} đội):`);
  let tot=0;for(const t of teams){const g=t.vExp??t.exp;tot+=g||0;console.log(`  ${TH_VI[t.th].padEnd(20)} ${t.members.join(' + ').padEnd(58)} ${g!=null?g.toFixed(3)+' géode/chuyến':''}  ~${Math.round(t.vMean??t.mean)} tầng`)}
  if(res.obj==='geo')console.log(`  Tổng ≈ ${tot.toFixed(2)} Géode suprême cho ${teams.length} chuyến${validate>0?` (kiểm ${validate} chuyến mới mỗi đội)`:''}`);
  if(A.out)fs.writeFileSync(A.out,JSON.stringify({from,region,plan,teams,total:tot},null,1));
  ws.forEach(w=>w.terminate());await pause();process.exit(0);
})().catch(async e=>{console.error('Lỗi:',e.message||e);ws.forEach(w=>w.terminate());await pause();process.exit(1)});
