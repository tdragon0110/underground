#!/usr/bin/env node
// UG Optimizer — app trên máy tính, giao diện giống hệt trang web.
// Mở một cửa sổ riêng (Edge/Chrome dạng ứng dụng) trỏ vào máy chủ nhỏ chạy ngay trên máy bạn (127.0.0.1).
// Không kết nối Internet, không đụng tới tài khoản hay save game. Đóng cửa sổ là app tự tắt.
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');

const PORT0=47231;                       // cố định để dữ liệu (danh sách Pokémon, kết quả, bộ nhớ đệm) được giữ giữa các lần mở
const exeDir=process.pkg?path.dirname(process.execPath):__dirname;
const dataDir=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'.local','share'),'UGOptimizer');
try{fs.mkdirSync(dataDir,{recursive:true})}catch(e){}
const logFiles=[path.join(dataDir,'ugapp.log'),path.join(exeDir,'UGOptimizer.log')];
const log=(...a)=>{const line=new Date().toISOString()+' ['+process.pid+'] '+a.join(' ')+'\n';for(const f of logFiles){try{fs.appendFileSync(f,line)}catch(e){}}};
const A=new Set(process.argv.slice(2));
log('start',process.version,process.platform,process.arch,JSON.stringify(process.argv.slice(2)));
// Windows: chạy lại chính nó ở chế độ ẩn để không còn cửa sổ đen (cửa sổ dòng lệnh chỉ chớp lên rồi tắt)
// (với file .exe đóng gói bằng pkg: phải truyền đường dẫn script nội bộ process.argv[1] làm tham số đầu, nếu không bản con sẽ coi '--child' là tên script)
const RELAUNCH=(process.platform==='win32'||process.env.UG_TEST_RELAUNCH==='1')&&process.pkg&&!A.has('--child')&&!A.has('--console');
if(RELAUNCH){
  console.log('Dang mo UG Optimizer...');
  try{const c=cp.spawn(process.execPath,[process.argv[1],...process.argv.slice(2),'--child'],{detached:true,windowsHide:true,stdio:'ignore'});c.unref();log('relaunched hidden pid',c.pid);setTimeout(()=>process.exit(0),300);}
  catch(e){log('relaunch failed',e&&e.message);A.add('--child');}
}
const NO_OPEN=A.has('--no-open');

// ---------- trang giao diện (cùng file index.html với web) ----------
const PAGE_FILE=path.join(__dirname,'..','index.html');
function page(){
  let h=fs.readFileSync(PAGE_FILE,'utf8');
  // Trên web: cấm mọi kết nối. Trong app: chỉ cho phép gọi về chính máy chủ cục bộ này (để tự nạp file game).
  h=h.replace("connect-src 'none'","connect-src 'self'");
  return h;
}

// ---------- tìm file game mới nhất ----------
function gameDirs(){return [exeDir,process.cwd(),path.join(os.homedir(),'Downloads')]}
function newestBundle(){let best=null;
  for(const d of gameDirs()){let fl=[];try{fl=fs.readdirSync(d)}catch(e){continue}
    for(const f of fl){if(!/^app\.[0-9a-f]{6,}\.js$/i.test(f))continue;const p=path.join(d,f);let st;try{st=fs.statSync(p)}catch(e){continue}
      if(st.isFile()&&st.size>500000&&(!best||st.mtimeMs>best.mtime))best={path:p,name:f,size:st.size,mtime:st.mtimeMs};}}
  return best;}

// ---------- máy chủ ----------
let lastPing=Date.now(),seen=false,byeAt=0,child=null,childAt=0,port=PORT0;const T0=Date.now();
function send(res,code,type,body){res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body)}
const server=http.createServer((req,res)=>{
  // chỉ nhận yêu cầu gửi tới đúng 127.0.0.1:port (chặn trang web lạ dùng tên miền giả trỏ về máy bạn)
  const host=String(req.headers.host||'');
  if(host!=='127.0.0.1:'+port&&host!=='localhost:'+port){send(res,403,'text/plain','forbidden');return}
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname.startsWith('/api/')){
    const org=req.headers.origin;
    if(org&&org!=='http://127.0.0.1:'+port&&org!=='http://localhost:'+port){send(res,403,'text/plain','forbidden');return}
  }
  if(u.pathname!=='/api/bye'){lastPing=Date.now();seen=true;}
  try{
    if(u.pathname==='/'||u.pathname==='/index.html'){send(res,200,'text/html; charset=utf-8',page());return}
    if(u.pathname==='/api/hello'){send(res,200,'application/json','{"app":"ugopt"}');return}
    if(u.pathname==='/api/ping'){send(res,200,'application/json','{}');return}
    if(u.pathname==='/api/bye'){byeAt=Date.now();log('page closed');send(res,200,'application/json','{}');return}
    if(u.pathname==='/api/bundle-info'){const b=newestBundle();send(res,b?200:404,'application/json',JSON.stringify(b?{name:b.name,size:b.size,mtime:b.mtime,dir:path.dirname(b.path)}:{dirs:gameDirs()}));return}
    if(u.pathname==='/api/bundle'){const b=newestBundle();if(!b){send(res,404,'text/plain','no bundle');return}
      res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Bundle-Name':b.name});fs.createReadStream(b.path).pipe(res);return}
    if(u.pathname==='/api/quit'){send(res,200,'application/json','{}');setTimeout(()=>process.exit(0),200);return}
    if(u.pathname==='/favicon.ico'){send(res,204,'image/x-icon','');return}
    send(res,404,'text/plain','not found');
  }catch(e){log('err',e&&e.stack||e);send(res,500,'text/plain','error')}
});

// ---------- mở cửa sổ ----------
function findBrowser(){
  const pf=[process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean);
  const cands=[];
  for(const b of pf){cands.push(path.join(b,'Microsoft','Edge','Application','msedge.exe'));}
  for(const b of pf){cands.push(path.join(b,'Google','Chrome','Application','chrome.exe'));}
  if(process.platform!=='win32')cands.push('/usr/bin/microsoft-edge','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  if(process.env.UG_BROWSER)cands.unshift(process.env.UG_BROWSER);
  return cands.find(p=>{try{return fs.statSync(p).isFile()}catch(e){return false}})||null;
}
function openWindow(url){
  const br=findBrowser();
  if(br){
    // hồ sơ riêng cho app: cửa sổ độc lập, dữ liệu app giữ trong thư mục UGOptimizer, đóng cửa sổ là biết app cần tắt
    const prof=path.join(dataDir,'window');
    const args=['--app='+url,'--user-data-dir='+prof,'--no-first-run','--no-default-browser-check','--disable-sync','--window-size=1280,860'];
    try{child=cp.spawn(br,args,{detached:false,stdio:'ignore',windowsHide:false});
      childAt=Date.now();
      child.on('exit',()=>{const lived=Date.now()-childAt;log('browser process exited after',lived,'ms');
        // Edge/Chrome thường chuyển cửa sổ sang tiến trình khác rồi thoát ngay → khi đó không tắt app, chờ tín hiệu từ trang
        if(lived>15000&&Date.now()-lastPing>5000){log('window closed, exit');setTimeout(()=>process.exit(0),300)}child=null;});
      child.on('error',e=>{log('spawn error',e.message);child=null;openDefault(url)});
      return;}catch(e){log('spawn failed',e.message)}
  }
  openDefault(url);
}
function openDefault(url){
  try{
    if(process.platform==='win32')cp.spawn('cmd',['/c','start','""',url],{stdio:'ignore',windowsHide:true});
    else if(process.platform==='darwin')cp.spawn('open',[url],{stdio:'ignore'});
    else cp.spawn('xdg-open',[url],{stdio:'ignore'});
  }catch(e){log('open failed',e.message)}
}

// ---------- khởi động ----------
function hello(p){return new Promise(res=>{const r=http.get({host:'127.0.0.1',port:p,path:'/api/hello',headers:{Host:'127.0.0.1:'+p},timeout:1500},x=>{let b='';x.on('data',d=>b+=d);x.on('end',()=>res(/ugopt/.test(b)))});r.on('error',()=>res(false));r.on('timeout',()=>{r.destroy();res(false)})})}
async function start(){
  for(let p=PORT0;p<PORT0+20;p++){
    port=p;
    const ok=await new Promise(res=>{server.once('error',e=>res(e.code));server.listen(p,'127.0.0.1',()=>res(true))});
    if(ok===true)break;
    if(ok==='EADDRINUSE'&&await hello(p)){ // app đang mở sẵn: chỉ mở thêm cửa sổ rồi thoát
      log('already running on',p);if(!NO_OPEN)openDefaultOrApp('http://127.0.0.1:'+p+'/');setTimeout(()=>process.exit(0),1500);return;}
  }
  const url='http://127.0.0.1:'+port+'/';
  log('listening',url,'bundle',JSON.stringify(newestBundle()));
  if(!NO_OPEN)openWindow(url);
  // dự phòng: nếu không còn cửa sổ nào gửi tín hiệu (mở bằng trình duyệt thường) thì tự tắt
  // dự phòng: cửa sổ đóng mà trình duyệt vẫn chạy ngầm, hoặc mở bằng trình duyệt thường → không còn tín hiệu thì tự tắt
  setInterval(()=>{if(NO_OPEN)return;const now=Date.now();
    if(byeAt&&lastPing>byeAt)byeAt=0;                                   // trang được tải lại → vẫn đang dùng
    if(byeAt&&now-byeAt>25000){log('window closed, exit');process.exit(0)}
    if(seen?now-lastPing>240000:now-T0>180000){log('no ping, exit');process.exit(0)}},2000);
}
function openDefaultOrApp(url){const br=findBrowser();if(br){try{cp.spawn(br,['--app='+url,'--user-data-dir='+path.join(dataDir,'window')],{stdio:'ignore',detached:true}).unref();return}catch(e){}}openDefault(url)}
process.on('uncaughtException',e=>log('uncaught',e&&e.stack||e));
if(!RELAUNCH||A.has('--child'))start();
