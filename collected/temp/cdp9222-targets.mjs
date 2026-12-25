import fs from 'node:fs';
const lines=fs.readFileSync('C:\\Users\\<user>\\AppData\\Local\\Microsoft\\Edge\\User Data\\DevToolsActivePort','utf8').split(/\r?\n/).map(s=>s.trim());
const bws=new WebSocket('ws://127.0.0.1:9222'+lines[1]);
await new Promise((res,rej)=>{bws.onopen=res;bws.onerror=rej;});
let id=1; const res=new Promise(r=>{bws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id===1)r(m);};});
bws.send(JSON.stringify({id:1,method:'Target.getTargets'}));
const m=await res; const ts=(m.result?.targetInfos||[]).filter(t=>t.type==='page'); console.log(JSON.stringify(ts.map(t=>({id:t.targetId,title:t.title,url:t.url,attached:t.attached})),null,2)); bws.close(); process.exit(0);
