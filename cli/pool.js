// Nhóm luồng Node cho app dòng lệnh: startPool(<file game>, <số luồng>)
const {Worker}=require('worker_threads'),path=require('path'),makePool=require(path.join(__dirname,'..','core','ugpool.js'));
module.exports=(bundle,size)=>makePool((onMsg,onDead)=>{const w=new Worker(path.join(__dirname,'ugworker.js'),{workerData:{bundle}});w.on('message',onMsg);w.on('error',onDead);return {post:m=>w.postMessage(m),kill:()=>w.terminate()}},size,{stall:600000});
