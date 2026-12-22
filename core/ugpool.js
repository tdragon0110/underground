/* Chia việc cho nhiều luồng, dùng chung cho web và app. spawn(onMsg,onDead) phải trả về {post(msg),kill()}. */
function makePool(spawn,size,opt){opt=opt||{};
  const slots=[],queue=[];let seq=0,gen=0;
  const alive=()=>slots.filter(s=>s.ready).length,notify=()=>opt.onState&&opt.onState(alive(),slots.length);
  let readyOk,readyNo;const ready=new Promise((a,b)=>{readyOk=a;readyNo=b});ready.catch(()=>{});
  function start(s){s.ready=false;s.job=null;s.w=spawn(m=>{ // tin nhắn từ luồng
      if(m.fail){dead(s,m.fail);return}
      if(m.ready){s.ready=true;notify();readyOk();pump();return}
      const t=s.job;if(!t||t.id!==m.id)return;s.job=null;pump();m.err?t.no(new Error(m.err)):t.ok(m.r)},
    ()=>s.ready?restart(s):dead(s,'Không khởi động được luồng mô phỏng'));}
  function dead(s,why){s.dead=true;if(slots.every(x=>x.dead)){const e=new Error(why);readyNo(e);for(const t of queue.splice(0))t.no(e)}}
  function restart(s){try{s.w.kill()}catch(e){}const t=s.job;s.job=null;s.ready=false;pool.restarts++;if(t){if(++t.tries>2)t.no(new Error('Một luồng bị dừng nhiều lần. Hãy thử lại hoặc giảm số luồng.'));else queue.unshift(t)}if(pool.restarts<50&&!pool.closed)start(s);notify();}
  function pump(){for(const s of slots){if(!queue.length)return;if(!s.ready||s.job)continue;const t=queue.shift();s.job=t;s.t0=Date.now();s.w.post({...t.msg,id:t.id})}}
  const call=msg=>new Promise((ok,no)=>{const t={id:++seq,msg,ok,no,tries:0};queue.push(t);pump()});
  // luồng giữ 1 việc quá lâu (treo) → khởi động lại và giao lại việc
  const dog=opt.stall&&setInterval(()=>{for(const s of slots)if(s.job&&Date.now()-s.t0>opt.stall&&!(opt.paused&&opt.paused()))restart(s)},5000);
  const pool={ready,restarts:0,closed:false,alive,call,
    cancel(){gen++;for(const t of queue.splice(0))t.no('cancelled')},
    close(){pool.closed=true;pool.cancel();clearInterval(dog);for(const s of slots)try{s.w.kill()}catch(e){}slots.length=0;notify()},
    // môi trường chạy cho 1 lần tính: cfg = {region,shb,night,from}
    env(cfg){const g=gen,live=()=>{if(g!==gen)throw 'cancelled'};let fast=false;return {
      get fast(){return fast},distrust(){fast=false},
      async check(specs){await ready;live();const W=Math.max(1,alive()),n=Math.max(2,Math.ceil(16/W));fast=(await Promise.all(Array.from({length:W},(_,i)=>call({op:'check',...cfg,n,salt:i*101,specs})))).every(x=>x===true);live();return fast},
      async cov(specs,from){live();return call({op:'cov',...cfg,specs,from})},
      // jobs: [{team,theme,n,seed}] → mảng kết quả theo đúng thứ tự hạt giống.
      // Gom nhiều đội cùng biome chạy chung vài hạt giống: các đội gặp đúng cùng đối thủ nên dùng lại được phép tính của nhau
      async run(jobs,onK,real){live();const useFast=fast&&!real,SZ=useFast?400:2,out=jobs.map(()=>[]),groups=new Map(),chunks=[];
        jobs.forEach((j,i)=>{const k=[j.theme,j.seed,j.n].join();groups.has(k)||groups.set(k,[]);groups.get(k).push(i)});
        for(const g of groups.values()){const j=jobs[g[0]];for(let a=0;a<g.length;a+=SZ){const ids=g.slice(a,a+SZ),w=Math.max(1,Math.floor(SZ/ids.length));for(let o=0;o<j.n;o+=w)chunks.push({ids,o,n:Math.min(w,j.n-o),theme:j.theme,seed:j.seed+o})}}
        let at=0;const width=2*Math.max(1,alive()); // chỉ xếp sẵn vài phần việc: bấm dừng là dừng ngay
        await Promise.all(Array.from({length:Math.min(width,chunks.length)},async()=>{while(at<chunks.length){live();const c=chunks[at++],r=await call({op:'run',...cfg,fast:useFast,theme:c.theme,n:c.n,seed:c.seed,teams:c.ids.map(i=>jobs[i].team)});live();
          c.ids.forEach((i,q)=>{for(let z=0;z<c.n;z++)out[i][c.o+z]=r[q][z]});onK&&onK(c.ids.length*c.n)}}));
        return out;}}}};
  for(let i=0;i<size;i++){const s={};slots.push(s);start(s)}
  return pool;}
if(typeof module!=='undefined'&&module.exports)module.exports=makePool;
