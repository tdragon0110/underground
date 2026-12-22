// Ghép index.html từ src/page.html + src/page.js + src/data.js + core/*.js:  node src/build.js
const fs=require('fs'),path=require('path'),R=(...p)=>fs.readFileSync(path.join(__dirname,...p),'utf8').trimEnd(),put=(s,k,v)=>{if(!s.includes(k))throw new Error('thiếu '+k);return s.replace(k,()=>v)};
let h=put(R('page.html'),'/*@@CORE@@*/',['ugshim','ugfast','ugengine','ugpool','ugcore'].map(f=>R('..','core',f+'.js')).join('\n'));
h=put(h,'/*@@PAGE@@*/',put(R('page.js'),'/*@@DATA@@*/',R('data.js')));
if((h.match(/<\/script>/g)||[]).length!==2)throw new Error('có </script> lạc trong code');
fs.writeFileSync(path.join(__dirname,'..','index.html'),h+'\n');console.log('index.html',Math.round(h.length/1024)+' KB');
