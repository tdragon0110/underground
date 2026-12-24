(function(){
'use strict';
/*@@DATA@@*/
const STAT={hp:'HP',atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe'};
const TYPE_COL={normal:'#A8A77A',fire:'#EE8130',water:'#6390F0',grass:'#7AC74C',electric:'#F7D02C',ice:'#96D9D6',fighting:'#C22E28',poison:'#A33EA1',ground:'#E2BF65',flying:'#A98FF3',psychic:'#F95587',bug:'#A6B91A',rock:'#B6A136',ghost:'#735797',dragon:'#6F35FC',dark:'#705746',steel:'#B7B7CE',fairy:'#D685AD'};
const BIOME={flooded:'Flooded',volcanic:'Volcanic',crystal:'Crystal',dark:'Dark',ancient:'Ancient',galleries:'Tunnels'},BIOME_T={flooded:'Water/Grass/Electric',volcanic:'Fire/Rock/Ground',crystal:'Ice/Psychic/Steel',dark:'Ghost/Dark/Poison',ancient:'Dragon/Fighting/Fairy',galleries:'Normal/Bug/Flying'};
const MODES={best:'🔎 Tìm đội tốt nhất',target:'🎯 Tối ưu theo mục tiêu',single:'🧪 Test 1 đội',own:'🧩 Xếp đội từ Pokémon đang có'};
const $=s=>document.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)],esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opts=(list,sel)=>list.map(([v,t])=>`<option value="${esc(v)}"${String(v)===String(sel??'')?' selected':''}>${esc(t)}</option>`).join(''),sum=(a,f)=>a.reduce((x,y)=>x+f(y),0),vi=(v,d)=>v.toFixed(d).replace('.',','),pc=x=>(x*100).toFixed(1)+'%';

// ---------- dữ liệu lưu trên máy bạn ----------
const LS='ugsim.v1',uid=()=>Math.random().toString(36).slice(2,9);
let state={roster:[],single:{uids:['','','']},target:{uids:['','']},settings:{},presets:{}};
try{Object.assign(state,JSON.parse(localStorage.getItem(LS)||'{}'))}catch(e){}
const S=state.settings;for(const [k,v] of Object.entries({theme:'volcanic',from:150,runs:200,region:'kalos',tab:'1',mode:'own',ownTeams:10,ownCap:3,ownPlan:{},threads:0,shinyBonus:16,night:0,farmView:'mine'}))if(S[k]==null)S[k]=v;
if(!MODES[S.mode])S.mode='own';if(!S.v3){S.runs=200;S.v3=1}
// PC của bạn (đọc từ game 24/12), nạp 1 lần: thay các con từng nhập từ ảnh cũ, giữ nguyên con bạn tự thêm và các chiêu đã cấm
if(!state.presets[PC_LIST.id]){const old=state.roster,known=new Set([...PC_LIST.old,...PC_LIST.mons.map(m=>m[0])]);
  state.roster=[...PC_LIST.mons.map(([id,level,rank,shiny,atk,pick])=>({uid:uid(),id,level,rank,shiny:!!shiny,like:atk?'atk':'spa',hate:atk?'spa':'atk',ban:old.find(x=>x.id===id&&!!x.shiny===!!shiny)?.ban||[],pick:!!pick})),...old.filter(m=>!known.has(m.id))];state.presets[PC_LIST.id]=1}
const save=()=>{try{localStorage.setItem(LS,JSON.stringify(state))}catch(e){}};save();
const idb=(mode,f)=>new Promise(res=>{try{const r=indexedDB.open('ugsim',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onerror=()=>res(null);r.onsuccess=()=>{const t=r.result.transaction('files',mode),q=f(t.objectStore('files'));t.oncomplete=()=>{r.result.close();res(q.result)};t.onerror=()=>res(null)}}catch(e){res(null)}}),idbGet=k=>idb('readonly',s=>s.get(k)),idbPut=(k,v)=>idb('readwrite',s=>s.put(v,k));
try{indexedDB.deleteDatabase('ugcache')}catch(e){} // bộ nhớ đệm của bản cũ, không còn dùng

// ---------- bộ máy game: chạy trong các luồng phụ, không có mạng ----------
let pool=null,meta=null,species={},code=null,busy=null;
const cfg=()=>({region:S.region,shb:S.shinyBonus/100,night:!!+S.night,from:+S.from}),autoThreads=()=>Math.min(8,navigator.hardwareConcurrency||2);
function workerCode(src){const p=UGCORE.patchCode(src);return p&&`(${ugShim})(self);\ntry{\n${p}\n}catch(e){}\n(()=>{const PC=self.__PC;if(!PC||!PC.Underground){postMessage({fail:'Không tìm thấy bộ máy Underground trong file game.'});return}
const E=(${makeEngine})(PC,self.__rng,${makeFast},${JSON.stringify(UGCORE.moduleNames(src))});onmessage=async e=>{const m=e.data;try{postMessage({id:m.id,r:await E.op(m)})}catch(x){postMessage({id:m.id,err:String(x&&x.message||x)})}};postMessage({ready:true})})();`}
async function loadCode(src,name){if(pool)pool.close();meta=null;code={code:src,name};$('#loadMsg').textContent='Đang nạp '+name+'… (vài giây)';
  try{const js=workerCode(src);if(!js)throw new Error('Không nhận ra cấu trúc file game (có thể game đã cập nhật).');const url=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
    pool=makePool((onMsg,onDead)=>{const w=new Worker(url);w.onmessage=e=>onMsg(e.data);w.onerror=e=>{e.preventDefault();onDead()};return {post:m=>w.postMessage(m),kill:()=>w.terminate()}},+S.threads||autoThreads(),{stall:180000,paused:()=>document.hidden,onState:n=>{const b=$('#poolBadge');b.style.display=n?'':'none';b.textContent='⚡ '+n+' luồng song song'}});
    await pool.ready;meta=await pool.call({op:'meta',...cfg()});onLoaded();idbPut('code',code);$('#loadMsg').innerHTML='✅ Đã nạp <b>'+esc(name)+'</b>. Lần sau mở trang sẽ tự nạp lại.';}
  catch(e){$('#loadMsg').innerHTML='<span class="err">❌ '+esc(e.message||e)+'</span>'}}
$('#fileIn').onchange=async e=>{const f=e.target.files[0];if(f&&!busy)loadCode(await f.text(),f.name)};
const nameOf=(id,m)=>{const s=species[id]||m;return s&&s.key?UGCORE.nameOf({id,num:Math.floor(id/100),...s}):'#'+id},typesOf=(id,m)=>(species[id]||m||{}).types||[];
function onLoaded(){species=Object.fromEntries(meta.species.map(s=>[s.id,s]));$('#engineBadge').textContent='Đã nạp bộ máy game';$('#engineBadge').classList.remove('warn');
  $('#speciesList').innerHTML=[...meta.species].sort((a,b)=>a.num-b.num||a.id-b.id).map(s=>`<option value="${esc(s.label='#'+s.num+' '+nameOf(s.id)+(s.fr.toLowerCase()!==nameOf(s.id).toLowerCase()?' ('+s.fr+')':''))}">`).join('');
  $('#themeSel').innerHTML=opts([['*','Tất cả 6 biome'],...meta.themes.map(t=>[t.key,`${BIOME[t.key]||t.name} (${BIOME_T[t.key]||''})`])],S.theme);$('#fromSel').innerHTML=opts(meta.starts.map(n=>[n,n]),S.from);$('#regionSel').innerHTML=opts(meta.regions.map(k=>[k,k[0].toUpperCase()+k.slice(1)]),S.region);
  $('#ownPlan').innerHTML='<span class="small mut">Chỉ định biome (tuỳ chọn):</span>'+meta.themes.map(t=>`<label class="small">${BIOME[t.key]||t.key} <select data-th="${t.key}">${opts([['','–'],[1,1],[2,2],[3,3]],S.ownPlan[t.key])}</select></label>`).join('')+'<button class="sm" id="planClr">Bỏ chỉ định</button>';
  $$('#ownPlan select').forEach(s=>s.onchange=()=>{s.value?S.ownPlan[s.dataset.th]=+s.value:delete S.ownPlan[s.dataset.th];save();modeInfo()});$('#planClr').onclick=()=>{S.ownPlan={};$$('#ownPlan select').forEach(s=>s.value='');save();modeInfo()};
  $$('button,input').forEach(b=>b.disabled=false);setBusy(null);refresh();guards();renderTop()}
async function guards(){const th=S.theme,el=$('#guardInfo');el.textContent='';if(meta&&th!=='*')try{el.textContent='Gardien (mỗi 10 tầng, chỉ số ×2) của biome này có thể là: '+(await pool.call({op:'guards',...cfg(),theme:th})).map(id=>nameOf(id)).join(', ')}catch(e){}}

// ---------- tab 1: danh sách Pokémon ----------
const label=(m,i)=>(i==null?'':(i+1)+'. ')+nameOf(m.id)+(m.shiny?' ✨':'')+' R'+(m.rank|0)+' Lv'+m.level,byUid=u=>state.roster.find(m=>m.uid===u);
function refresh(){renderRoster();renderPicks();modeInfo()}
function findSpecies(q){q=q.trim().toLowerCase();const L=meta.species,n=q.replace(/^#/,'');if(!q)return null;return L.find(s=>s.label.toLowerCase()===q)||(/^\d+$/.test(n)?L.find(s=>s.id===+n):L.find(s=>nameOf(s.id).toLowerCase()===q||s.fr.toLowerCase()===q)||L.find(s=>nameOf(s.id).toLowerCase().startsWith(q)||s.fr.toLowerCase().startsWith(q)))}
$('#addBtn').onclick=()=>{const s=findSpecies($('#addSearch').value);if(!s){alert('Không tìm thấy Pokémon này.');return}state.roster.push({uid:uid(),id:s.id,level:100,rank:0,shiny:false,like:'',hate:'',ban:[],pick:true});$('#addSearch').value='';save();refresh()};
$('#addSearch').onkeydown=e=>{if(e.key==='Enter')$('#addBtn').click()};
$('#exportBtn').onclick=async()=>{const t=JSON.stringify({roster:state.roster});try{await navigator.clipboard.writeText(t);alert('Đã sao chép danh sách vào clipboard.')}catch(e){prompt('Sao chép đoạn này:',t)}};
$('#importBtn').onclick=()=>{const t=prompt('Dán danh sách đã xuất:');if(!t)return;try{const L=JSON.parse(t).roster.filter(m=>m&&m.id);if(!L.length)throw 0;state.roster=L.map(m=>({level:100,rank:0,like:'',hate:'',ban:[],pick:true,...m,uid:m.uid||uid()}));save();refresh()}catch(e){alert('Dữ liệu không hợp lệ.')}};
function renderRoster(){const tb=$('#rosterTbl tbody');tb.innerHTML=state.roster.length?'':'<tr><td colspan="10" class="mut">Chưa có Pokémon nào. Gõ tên ở ô phía trên rồi bấm “+ Thêm”.</td></tr>';
  state.roster.forEach((m,i)=>{if(!species[m.id])return;const tr=document.createElement('tr'),ban=document.createElement('tr'),stat=k=>opts([['','—'],...Object.entries(STAT).slice(1)],m[k]);
    tr.innerHTML=`<td><input type="checkbox" data-f="pick" ${m.pick!==false?'checked':''} title="Dùng khi tìm/xếp đội"> ${i+1}</td><td><b>${esc(nameOf(m.id))}</b><br><span class="types">${typesOf(m.id).map(t=>`<span style="background:${TYPE_COL[t]}">${t}</span>`).join('')}</span></td>
      <td><input type="number" min="1" max="100" data-f="level" value="${m.level}"></td><td><select data-f="rank">${opts([0,1,2,3,4,5].map(r=>[r,r]),m.rank)}</select></td><td><input type="checkbox" data-f="shiny" ${m.shiny?'checked':''}></td>
      <td><select data-f="like">${stat('like')}</select></td><td><select data-f="hate">${stat('hate')}</select></td><td class="stats">…</td><td class="mv">…</td><td><button class="danger sm" title="Xoá">✕</button></td>`;
    ban.innerHTML=`<td></td><td colspan="9"><details><summary>Cấm chiêu (${(m.ban||[]).length})</summary><div class="bans">…</div></details></td>`;
    tr.onchange=e=>{const f=e.target.dataset.f,v=e.target.type==='checkbox'?e.target.checked:e.target.value;if(!f)return;m[f]=f==='level'?Math.max(1,Math.min(100,+v||1)):f==='rank'?+v:v;
      if((f==='like'||f==='hate')&&m.like&&m.like===m.hate){const o=f==='like'?'hate':'like';m[o]='';tr.querySelector(`[data-f=${o}]`).value='';alert('Thích và Ghét không thể là cùng một chỉ số.')}
      save();if(f!=='pick'){showInfo(m,tr,ban);renderPicks()}modeInfo()};
    tr.querySelector('.danger').onclick=()=>{state.roster.splice(state.roster.indexOf(m),1);save();refresh()};
    tb.append(tr,ban);showInfo(m,tr,ban)})}
async function showInfo(m,tr,ban){let r;try{r=await pool.call({op:'info',...cfg(),spec:specOf(m)})}catch(e){return}tr.querySelector('.stats').innerHTML=Object.keys(STAT).map(k=>`${STAT[k]} <b>${r.stats[k]}</b>`).join(' · ');
  const mv=k=>esc(UGCORE.nameOf({key:k}));tr.querySelector('.mv').innerHTML=`${mv(r.move.k)}<br><span class="mut">${r.move.type} · ${r.move.cat==='phys'?'vật lý':'đặc biệt'} · ${Math.round(r.move.pow)}</span>`;
  const bx=ban.querySelector('.bans');bx.innerHTML=r.learn.map(x=>`<label><input type="checkbox" value="${x.k}" ${(m.ban||[]).includes(x.k)?'checked':''}> ${mv(x.k)} <span class="mut">(${x.type}, ${Math.round(x.pow)})</span></label>`).join('')||'<span class="mut">Không có chiêu gây sát thương.</span>';
  bx.onchange=()=>{m.ban=$$('input:checked',bx).map(x=>x.value);save();ban.querySelector('summary').textContent=`Cấm chiêu (${m.ban.length})`;showInfo(m,tr,ban)}}
const specOf=m=>({id:m.id,level:m.level,rank:m.rank,shiny:m.shiny,like:m.like||null,hate:m.hate||null,ban:m.ban||[]}),ticked=()=>state.roster.filter(m=>m.pick!==false&&species[m.id]),entryOf=m=>UGCORE.entry(m,species[m.id]);

// ---------- tab 2: chọn chế độ và chạy ----------
function renderPicks(){const L=[['','— chọn —'],...state.roster.map((m,i)=>[m.uid,label(m,i)])];
  for(const [box,key,title] of [['#targetPick','target','Chọn trước'],['#singleTeam','single','Đội test']]){$(box).innerHTML=`<div class="team"><b>${title}</b>${state[key].uids.map(u=>`<select>${opts(L,u)}</select>`).join('')}</div>`;$$(box+' select').forEach((s,k)=>s.onchange=()=>{state[key].uids[k]=s.value;save();modeInfo()})}}
function teamError(ms){const E=ms.map(entryOf);if(new Set(E.map(e=>e.num)).size<E.length)return 'Mỗi đội cần 3 loài khác nhau.';if(E.filter(e=>e.mega).length>1)return 'Mỗi đội chỉ được 1 Mega (luật của game).';
  if(!UGCORE.apartOk(E.map(e=>e.spec.id)))return 'Kyurem đen không chung đội với Zekrom hay Kyurem trắng; Kyurem trắng không chung đội với Reshiram (shiny hay thường đều vậy).';return ''}
// chuẩn bị việc cần chạy theo chế độ; trả về {err} hoặc {fn,job,mons}
function setup(){const mo=S.mode,base={from:+S.from,runs:+S.runs},T=ticked(),one=mo==='best'||mo==='target';if(one&&S.theme==='*')return {err:'Hãy chọn MỘT biome ở mục 4 (mỗi chuyến chỉ có một biome).'};
  if(mo==='single'){const ms=state.single.uids.map(byUid);if(ms.includes(undefined))return {err:'Hãy chọn đủ 3 Pokémon cho đội test.'};const err=teamError(ms);if(err)return {err};const ths=S.theme==='*'?meta.themes.map(t=>t.key):[S.theme];
    return {fn:'trial',mons:ms,job:{...base,roster:ms.map(entryOf),salt:Math.floor(Math.random()*2e5),teams:ths.map(th=>({th,ix:[0,1,2]}))}}}
  if(mo==='own'){const n=T.length,plan=Object.keys(S.ownPlan).length?S.ownPlan:null,want=plan?sum(Object.values(plan),x=>x):+S.ownTeams,t=Math.min(want,Math.floor(n/3),plan?99:6*S.ownCap);if(n<3)return {err:`Cần tick ít nhất 3 Pokémon ở tab 1 (đang tick ${n}).`};
    return {fn:'optimize',mons:T,note:`Đang tick <b>${n}</b> Pokémon → xếp <b>${t}</b> đội${plan?' ('+Object.entries(plan).map(([k,v])=>BIOME[k]+' '+v).join(', ')+')':`, tối đa ${S.ownCap} đội mỗi biome`}.`+(t<want?` <span class="err">Muốn ${want} đội cần ít nhất ${want*3} con và đủ suất biome.</span>`:''),job:{...base,roster:T.map(entryOf),themes:meta.themes.map(x=>x.key),teams:t,cap:+S.ownCap,plan}}}
  const fx=mo==='target'?[...new Set(state.target.uids)].map(byUid).filter(Boolean):[],err=teamError(fx);if(err)return {err};const free=T.filter(m=>!fx.includes(m)),L=[...fx,...free];if(L.length<3)return {err:'Cần tick thêm Pokémon ở tab 1.'};
  const k=3-fx.length;let c=1;for(let i=0;i<k;i++)c=c*(free.length-i)/(i+1);
  return {fn:'search',mons:L,note:`${fx.length?`Chọn trước <b>${fx.map(m=>esc(label(m))).join(' · ')}</b> → tìm <b>${k}</b> con còn thiếu`:'Tìm cả <b>3</b> con'} trong <b>${free.length}</b> Pokémon được tick: chấm nhanh cả <b>${Math.round(c).toLocaleString('vi')}</b> tổ hợp, rồi chạy thử các đội mạnh nhất.`,job:{...base,roster:L.map(entryOf),theme:S.theme,fixed:fx.map((_,i)=>i),top:fx.length?3:10}}}
function modeInfo(){if(!meta)return;const s=setup();$('#modeInfo').innerHTML=s.err?`<span class="err">${esc(s.err)}</span>`:s.note||''}
function setMode(mo){S.mode=mo;save();$$('.modes button').forEach(b=>b.classList.toggle('on',b.dataset.mode===mo));$$('.mode-box').forEach(b=>b.classList.toggle('on',b.dataset.for.split(' ').includes(mo)));modeInfo();showResult()}
$$('.modes button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
function setBusy(b){busy=b;$('#goBtn').disabled=!!b||!meta;$('#cancelBtn').disabled=!b;$$('#secRun select,#ownPlan select,#modeOwn select,[data-recheck]').forEach(s=>s.disabled=!!b)}
let rate=[];
async function execute(name,fn,job,mons,onProg){ // chạy 1 việc; trả về {teams,…} đã kèm Pokémon và đồ rơi trung bình, hoặc null nếu bị dừng
  const t0=Date.now(),env=pool.env(cfg());setBusy(name);rate=[[t0,0]];let total=0,last=0,lastL='';
  try{const [r,L]=await Promise.all([UGCORE[fn](job,env,(d,t,l)=>{if(l!==lastL||d<last)last=0;total+=d-last;last=d;lastL=l;const now=Date.now();rate.push([now,total]);while(rate.length>2&&now-rate[0][0]>8000)rate.shift();const v=(total-rate[0][1])/Math.max(.5,(now-rate[0][0])/1000);
      onProg(d/Math.max(1,t),`${l}: ${d.toLocaleString('vi')}/${t.toLocaleString('vi')} chuyến · ${Math.round((now-t0)/1000)} giây · ${Math.round(v).toLocaleString('vi')} chuyến/giây`)}),pool.call({op:'loot',...cfg()})]);
    const snap=m=>({uid:m.uid,id:m.id,key:species[m.id].key,types:species[m.id].types,shiny:!!m.shiny,like:m.like,hate:m.hate,level:m.level,rank:m.rank,ban:m.ban});
    return {...r,from:job.from,shb:S.shinyBonus/100,night:+S.night,sec:Math.round((Date.now()-t0)/1000),teams:r.teams.map(t=>({th:t.th,exp:t.exp,se:t.se,mean:t.mean,recs:t.recs,loot:UGCORE.lootAvg(t.recs,L),mons:t.ix.map(i=>snap(mons[i]))}))}}
  catch(e){if(e==='cancelled')return null;throw e}finally{setBusy(null)}}
const RES={};idbGet('results-v2').then(r=>{Object.assign(RES,r||{});showResult()});
$('#goBtn').onclick=async()=>{const mo=S.mode,s=setup();if(busy)return;if(s.err){alert(s.err);return}const bar=(x,t)=>{$('#progBar').style.width=Math.round(100*x)+'%';$('#progMsg').textContent=`[${MODES[mo]}] ${t}`};
  try{const r=await execute(mo,s.fn,s.job,s.mons,bar);if(!r){$('#progMsg').textContent='Đã dừng.';return}RES[mo]=r;idbPut('results-v2',RES);bar(1,`Xong trong ${r.sec} giây.`);showResult()}catch(e){$('#progMsg').innerHTML='<span class="err">Lỗi: '+esc(e.message||e)+'</span>'}};
$('#cancelBtn').onclick=()=>{pool.cancel();$('#progMsg').textContent='Đang dừng…'};
const condTxt=r=>`từ tầng ${r.from}, shiny +${Math.round(r.shb*100)}%, gửi ${r.night?'ban đêm':'ban ngày'}, mỗi đội ${r.runs} chuyến`;
function showResult(){const r=RES[S.mode],box=$('#results');$('#resTitle').textContent='Kết quả — '+MODES[S.mode];box.classList.toggle('mut',!r);if(!r){box.textContent='Chưa có kết quả cho chế độ này.';return}
  if(S.mode==='single'){box.innerHTML=`<p class="note">${r.teams[0].mons.map(m=>esc(nameOf(m.id,m))+(m.shiny?' ✨':'')).join(' · ')} — ${condTxt(r)}.</p>`+dashboard(r.teams);return}
  if(!r.teams.length){box.innerHTML='<span class="err">Không ghép được đội nào đúng luật từ các Pokémon đang tick.</span>';return}
  const geo=r.obj==='geo',tot=sum(r.teams,t=>geo?t.exp:t.mean),used=new Set(r.teams.flatMap(t=>t.mons.map(m=>m.uid))),rest=S.mode==='own'?ticked().filter(m=>!used.has(m.uid)):[];
  box.innerHTML=(S.mode==='own'?`<h3 style="font-size:15px">${r.teams.length} đội — tổng <b>${vi(tot,2)}</b> ${geo?'Géode suprême kỳ vọng mỗi ngày':'tầng'}</h3>`:'')+`<p class="note">Đã thử ${r.tried.toLocaleString('vi')} đội trong ${r.sec} giây; ${condTxt(r)} (chuyến mới hoàn toàn, không dùng để chọn đội). ${r.fast?'Kết quả đã đối chiếu khớp với bộ máy thật của game.':'Bản game này khác bộ máy nhanh nên đã dùng bộ máy thật (chậm hơn).'}${rest.length?' Chưa dùng: '+rest.map(m=>esc(label(m))).join(', ')+'.':''} Bấm vào một thẻ để xem chi tiết.</p>`+grid(r.teams,'own');bindCards(box)}

// ---------- thống kê 1 đội ----------
const floors=recs=>recs.map(UGCORE.floorOf);
function stats(recs){const f=floors(recs).sort((a,b)=>a-b),n=f.length,mean=sum(f,x=>x)/n;return {n,mean,se:Math.sqrt(sum(f,x=>(x-mean)**2)/Math.max(1,n-1)/n),med:(f[(n-1)>>1]+f[n>>1])/2,min:f[0],max:f[n-1],r300:f.filter(x=>x>=300).length/n,lost:recs.filter(r=>r<0).length/n}}
const bars=rows=>'<div class="bars">'+rows.map(([l,v])=>`<div class="bar"><span>${l}</span><div class="t"><i style="width:${(v*100).toFixed(1)}%"></i></div><span class="p">${pc(v)}</span></div>`).join('')+'</div>';
function dashboard(teams){const all=teams.flatMap(t=>t.recs),f=floors(all),n=f.length,row=t=>{const a=stats(t.recs);return `<tr><td>${esc(BIOME[t.th])}</td><td>${a.n}</td><td>${a.mean.toFixed(1)} <span class="mut small">±${(1.96*a.se).toFixed(1)}</span></td><td>${a.med}</td><td>${a.min}–${a.max}</td><td>${pc(a.lost)}</td>${[4,3,2,1,0].map(i=>`<td>${vi(t.loot[i],i===4?3:2)}</td>`).join('')}<td>${Math.round(t.loot[5]).toLocaleString('vi')}</td><td>${t.loot[6].toFixed(0)}</td></tr>`};
  const lo=Math.floor(Math.min(...f)/25)*25,hi=Math.max(...f),bins=[];for(let x=lo;x<=hi;x+=25)bins.push([x+'–'+(x+24),f.filter(v=>v>=x&&v<x+25).length/n]);
  return `<div class="dash"><div style="overflow:auto"><table class="btbl"><tr><th>Biome</th><th>Chuyến</th><th>Tầng TB</th><th>Trung vị</th><th>Thấp–cao</th><th>Thua Gardien</th><th>Géode suprême</th><th>Légendaire</th><th>Rare</th><th>Peu commune</th><th>Commune</th><th>Tiền</th><th>Mảnh</th></tr>${[...teams].sort((a,b)=>b.mean-a.mean).map(row).join('')}</table></div>
    <div class="cols"><div><h3>Phân bố tầng dừng</h3>${bars(bins)}</div><div><h3>Tỉ lệ tới được tầng</h3>${bars([100,150,200,250,300,350,400,450].map(m=>['Tầng '+m,f.filter(x=>x>=m).length/n]))}</div></div>
    <p class="note">Đồ rơi là <b>kỳ vọng trung bình mỗi chuyến</b>, tính từ bảng rơi đồ của game theo tầng dừng. Géode suprême chỉ rơi từ tầng 150.</p></div>`}

// ---------- thẻ đội (tab 2 và tab 3) ----------
const CARDS={};const tier=m=>m>=350?['S+','sp']:m>=300?['S','s']:m>=260?['A','a']:m>=200?['B','b']:['C','c'],OWN={ok:'✓',low:'◐',no:'✗'};
const taste=m=>[m.hate&&'-'+STAT[m.hate],m.like&&'+'+STAT[m.like]].filter(Boolean).join(' ')||'Neutral';
function grid(teams,src,own){return '<div class="tgrid">'+teams.map((t,i)=>{const key=src+i,[g,c]=tier(t.mean);CARDS[key]={t,i,src,own};
  return `<button class="tcard" data-card="${key}"><div class="tc-h"><span>${String(i+1).padStart(2,'0')} · ${esc(BIOME[t.th])}</span><span class="tier ${c}">${g}</span></div><div class="tc-m"><b>${t.exp!=null?vi(t.exp,3):t.mean.toFixed(1)}</b><span>${t.exp!=null?'géode/chuyến':'tầng'}</span></div>
    ${t.mons.map((m,p)=>{const ts=typesOf(m.id,m),n=nameOf(m.id,m),o=own&&own[i+'|'+p];return `<div class="tc-r"><span class="tc-i" style="background:linear-gradient(135deg,${TYPE_COL[ts[0]]||'#56706a'} 50%,${TYPE_COL[ts[1]||ts[0]]||'#56706a'} 50%)">${esc(n[0])}</span><span class="tc-n">${esc(n)}${m.shiny?' ✨':''}${o?`<span class="own ${o.st}">${OWN[o.st]}</span>`:''}</span><span class="tc-x">${esc(taste(m))}</span></div>`}).join('')}
    <div class="tc-f"><span>${t.recs.length} chuyến</span><span>TB ${t.mean.toFixed(1)} tầng</span></div></button>`}).join('')+'</div>'}
const bindCards=box=>$$('[data-card]',box).forEach(b=>b.onclick=()=>openCard(b.dataset.card));
function openCard(key){const {t,i,own}=CARDS[key],a=stats(t.recs),[g,c]=tier(t.mean),box=(l,v,s)=>`<div><div class="l">${l}</div><div class="v">${v}</div>${s?`<div class="l">${s}</div>`:''}</div>`;
  $('#tmBody').innerHTML=`<div class="mhead"><span>${String(i+1).padStart(2,'0')} · ${esc(BIOME[t.th])} (${BIOME_T[t.th]})</span><span class="tier ${c}">${g}</span></div>
    <div class="mons" style="margin-top:10px">${t.mons.map((m,p)=>{const o=own&&own[i+'|'+p];return `<div class="mon"><b>${esc(nameOf(m.id,m))}</b> ${m.shiny?'✨':''} <span class="mut">Lv${m.level??100} · R${m.rank??5}</span>${o?` <span class="own ${o.st}">${OWN[o.st]} ${esc(o.txt)}</span>`:''}<br><span class="tag up">Thích ${STAT[m.like]||'—'}</span><span class="tag dn">Ghét ${STAT[m.hate]||'—'}</span>${m.ban&&m.ban.length?`<br><span class="mut">Cấm chiêu: ${m.ban.map(k=>esc(UGCORE.nameOf({key:k}))).join(', ')}</span>`:''}</div>`}).join('')}</div>
    <div class="mstats">${t.exp!=null?box('Géode suprême',vi(t.exp,3),'±'+vi(1.96*t.se,3)+' (95%)'):''}${box('Tầng trung bình',a.mean.toFixed(1),'±'+(1.96*a.se).toFixed(1)+' (95%)')}${box('Trung vị',a.med)}${box('Thấp–cao',a.min+'–'+a.max)}${box('Tới tầng 300',pc(a.r300))}${box('Thua Gardien',pc(a.lost))}</div>
    <div class="row"><button class="sm" id="toTest">→ Đưa vào Test 1 đội</button><button class="sm" data-recheck>Kiểm tra lại bằng bộ máy thật (200 chuyến mới)</button></div><p id="tmMsg" class="small mut"></p>${dashboard([t])}`;$('#tmodal').hidden=false;
  // tìm 3 con trong danh sách tab 1 (cùng loài, cùng shiny, ưu tiên hạng/cấp cao); thiếu thì thêm vào
  $('#toTest').onclick=e=>{const used=new Set();state.single.uids=t.mons.map(m=>{let r=[...state.roster].filter(x=>!used.has(x.uid)&&(x.uid===m.uid||x.id===m.id&&!!x.shiny===!!m.shiny)).sort((x,y)=>(y.uid===m.uid)-(x.uid===m.uid)||y.rank-x.rank||y.level-x.level)[0];
      if(!r)state.roster.push(r={uid:uid(),id:m.id,level:100,rank:5,shiny:!!m.shiny,like:m.like||'',hate:m.hate||'',ban:[],pick:false});used.add(r.uid);return r.uid});save();if(meta)refresh();e.target.disabled=true;e.target.textContent='Đã đặt vào Test 1 đội (tab 2) ✓'};
  const b=$('[data-recheck]');b.disabled=!!busy||!meta;b.onclick=async()=>{const ms=t.mons.map(m=>({level:100,rank:5,ban:[],...m})),msg=$('#tmMsg'),keep=S.from;S.from=t.from||S.from;
    try{const r=await execute('recheck','trial',{roster:ms.map(entryOf),teams:[{th:t.th,ix:[0,1,2]}],from:+S.from,runs:200,real:true,salt:Math.floor(Math.random()*2e5)},ms,(x,l)=>{if(msg)msg.textContent=l});if(!r){msg.textContent='Đã dừng.';return}
      const n=r.teams[0];msg.innerHTML=`Bộ máy thật của game, 200 chuyến mới: <b>${n.exp!=null?vi(n.exp,3)+' ±'+vi(1.96*n.se,3)+' géode/chuyến, ':''}${n.mean.toFixed(1)} tầng</b> (${r.sec} giây). Con số trên thẻ: ${t.exp!=null?vi(t.exp,3)+', ':''}${t.mean.toFixed(1)} tầng.`}catch(e){msg.textContent='Lỗi: '+(e.message||e)}finally{S.from=keep;save()}}}
const closeCard=()=>{$('#tmodal').hidden=true};$('#tmClose').onclick=closeCard;$('#tmodal').onclick=e=>{if(e.target.id==='tmodal')closeCard()};document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCard()});

// ---------- tab 3: đội farm tính sẵn ----------
// so từng vị trí của đội lý tưởng với danh sách tab 1; mỗi con của bạn chỉ dùng cho 1 vị trí
function idealOwn(T){const free=[...state.roster],out={},slots=T.teams.flatMap((t,i)=>t.mons.map((m,p)=>({k:i+'|'+p,m}))),full=x=>x.rank>=5&&x.level>=100,lv=x=>`R${x.rank|0} Lv${x.level|0}`,same=(x,m)=>x.id===m.id&&!!x.shiny===!!m.shiny;
  const pass=(test,st,txt)=>{for(const {k,m} of slots){if(out[k])continue;const x=free.filter(r=>test(r,m)).sort((a,b)=>b.rank-a.rank||b.level-a.level)[0];if(x){free.splice(free.indexOf(x),1);out[k]={st,txt:txt(x,m)}}}};
  pass((x,m)=>same(x,m)&&full(x),'ok',()=>'đã có');pass((x,m)=>x.id===m.id&&x.shiny&&full(x),'ok',()=>'dùng bản ✨ của bạn (mạnh hơn)');pass((x,m)=>x.id===m.id&&full(x),'low',()=>`chỉ có bản thường R5 Lv100 (yếu hơn bản ✨ ${Math.round(T.shb*100)}%)`);
  pass(same,'low',x=>`có ${lv(x)} → cần R5 Lv100`);pass((x,m)=>x.id===m.id,'low',x=>`có bản ${x.shiny?'✨':'thường'} ${lv(x)} → cần R5 Lv100`);
  pass((x,m)=>m.base&&x.id===m.base,'low',(x,m)=>`có ${UGCORE.nameOf({key:m.baseKey})}${x.shiny?' ✨':''} ${lv(x)} → cần đá Mega${x.shiny?' shiny':''}${full(x)?'':' và nuôi lên R5 Lv100'}`);
  for(const {k,m} of slots)out[k]=out[k]||{st:'no',txt:m.legmega?'chưa có · bắt ở Raid Méga huyền thoại':m.base?`chưa có · cần 1 ${UGCORE.nameOf({key:m.baseKey})}${m.shiny?' ✨':''} + đá Mega${m.shiny?' shiny':''}`:'chưa có'};return out}
function renderTop(){const ideal=S.farmView==='ideal',T=ideal?FARM_IDEAL:FARM,tot=sum(T.teams,t=>t.exp),n={},own=ideal?idealOwn(T):null;T.teams.forEach(t=>n[t.th]=(n[t.th]||0)+1);
  $$('#farmSegs button').forEach(b=>{b.classList.toggle('on',(b.dataset.fv==='ideal')===ideal);b.onclick=()=>{S.farmView=b.dataset.fv;save();renderTop()}});
  $('#topTitle').innerHTML=(ideal?'🏆 Đội hình lý tưởng — 10 đội farm Géode suprême':`💎 ${T.teams.length} đội farm Géode suprême của bạn`)+` <span class="mut small">(${ideal?'mọi Pokémon trong game':'PC '+T.pc} · bản game ${T.build})</span>`;
  $('#topIntro').innerHTML=(ideal?`Tìm trên <b>mọi Pokémon trong game</b> có tổng chỉ số gốc ≥ 480 (${T.pool} loài), mỗi loài 1 bản ✨ + 1 bản thường, R5 Lv100. `:'')+`Mỗi Pokémon đi 1 chuyến/ngày, mỗi biome tối đa 3 đội, mỗi đội 1 Mega. Tính ${condTxt(T)}.<br><b>Tổng ≈ ${vi(tot,2)} Géode suprême / ngày</b>${ideal?` (đội của bạn hiện ≈ ${vi(sum(FARM.teams,t=>t.exp),2)})`:''} · ${Object.entries(n).map(([k,v])=>BIOME[k]+' '+v).join(' · ')}.
    <br>Hạng theo tầng trung bình: <b>S+</b> ≥ 350 · <b>S</b> ≥ 300 · <b>A</b> ≥ 260 · <b>B</b> ≥ 200. ${ideal?'<span class="own ok">✓</span> đã có · <span class="own low">◐</span> cần nuôi thêm hoặc cần đá Mega · <span class="own no">✗</span> chưa có. ':''}Bấm vào thẻ để xem chi tiết.`;
  let need='';if(ideal){const rows=T.teams.flatMap((t,i)=>t.mons.map((m,p)=>({m,i,o:own[i+'|'+p]}))),rk={no:0,low:1,ok:2},c=k=>rows.filter(r=>r.o.st===k).length;rows.sort((a,b)=>rk[a.o.st]-rk[b.o.st]||a.i-b.i);
    need=`<h3 style="margin:6px 0 2px">Cần nuôi thêm <span class="mut small">· đã đủ ${c('ok')}/${rows.length} · cần nuôi tiếp ${c('low')} · chưa có ${c('no')}</span></h3><div class="need">${rows.map(({m,i,o})=>`<span class="${o.st}">${OWN[o.st]} ${esc(nameOf(m.id,m))}${m.shiny?' ✨':''} <span class="mut">· đội ${i+1}${o.txt==='đã có'?'':' · '+esc(o.txt)}</span></span>`).join('')}</div>`}
  $('#topBox').innerHTML=need+grid(T.teams.map(t=>({...t,from:T.from})),ideal?'ideal':'farm',own);bindCards($('#topBox'))}

// ---------- các ô cài đặt, tab ----------
$('#runsSel').innerHTML=opts([100,200,500,1000].map(n=>[n,n]),S.runs);$('#shbSel').innerHTML=opts([0,2,4,6,8,10,12,14,16,18,20].map(v=>[v,'+'+v+'%']),S.shinyBonus);$('#nightSel').innerHTML=opts([[0,'Ban ngày (8h–20h)'],[1,'Ban đêm (20h–8h)']],S.night);
$('#threadSel').innerHTML=opts([[0,`Tự động (${autoThreads()})`],...Array.from({length:Math.min(16,navigator.hardwareConcurrency||2)},(_,i)=>[i+1,i+1])],S.threads);$('#ownTeams').innerHTML=opts(Array.from({length:18},(_,i)=>[i+1,i+1]),S.ownTeams);$('#ownCap').innerHTML=opts([1,2,3,4,5,6].map(i=>[i,i]),S.ownCap);
for(const [id,key] of [['theme','theme'],['from','from'],['runs','runs'],['region','region'],['shb','shinyBonus'],['night','night'],['thread','threads'],['ownTeams','ownTeams'],['ownCap','ownCap']]){const el=$('#'+id)||$('#'+id+'Sel');
  el.onchange=()=>{S[key]=/^(theme|region)$/.test(key)?el.value:+el.value;save();if(key==='threads'){if(code)loadCode(code.code,code.name);return}if(!meta)return;modeInfo();if(key==='theme'||key==='region')guards();if(key==='shinyBonus'||key==='region')renderRoster()}}
for(const [id,v] of [['#tickAll',true],['#tickNone',false]])$(id).onclick=()=>{state.roster.forEach(m=>m.pick=v);save();refresh()};
const tab=n=>{$$('nav.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===n));$$('.pane').forEach(p=>p.classList.toggle('on',p.id==='pane'+n));S.tab=n;save()};$$('nav.tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));$('#goTab1').onclick=()=>tab('1');
tab(String(S.tab));setMode(S.mode);renderTop();$('#goBtn').disabled=true;

// ---------- khởi động; app trên máy tự lấy file game mới nhất (cạnh app hoặc trong Downloads) ----------
const APP=location.protocol==='http:'&&/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
if(APP){const ping=()=>fetch('/api/ping').catch(()=>{});ping();setInterval(ping,20000);addEventListener('pagehide',()=>{try{navigator.sendBeacon('/api/bye')}catch(e){}});$('header h1').insertAdjacentHTML('beforeend',' <span class="badge" title="Đang chạy trong app trên máy, offline">🖥 App</span>')}
(async()=>{const saved=await idbGet('code');
  if(APP)try{const r=await fetch('/api/bundle-info'),b=r.ok&&await r.json();if(b&&(!saved||saved.name!==b.name)){loadCode(await (await fetch('/api/bundle')).text(),b.name);return}if(!b&&!saved)$('#loadMsg').innerHTML='Chưa thấy file game <b>app.xxxxxxxxxx.js</b> trong thư mục Downloads hoặc cạnh app. Lưu file game vào đó rồi mở lại app, hoặc chọn file ở trên.'}catch(e){}
  if(saved&&saved.code)loadCode(saved.code,saved.name)})();
})();
