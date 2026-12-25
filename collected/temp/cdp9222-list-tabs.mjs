import fs from 'node:fs';
let browserWs = null;
try {
  const lines = fs.readFileSync('C:\\Users\\<user>\\AppData\\Local\\Microsoft\\Edge\\User Data\\DevToolsActivePort','utf8').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if (lines[1]) browserWs = 'ws://127.0.0.1:9222' + lines[1];
} catch {}
if (!browserWs) {
  const log = fs.readFileSync('C:\\Users\\<user>\\DoubaoWork\\chats\\2026-12-17\\new-chat-1\\edge-cdp-daemon-cpp-v2-9222.log','utf8');
  const all = [...log.matchAll(/connecting (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[0-9a-f-]+)/g)];
  browserWs = all[all.length-1][1].replace(/^ws:\/\/127\.0\.0\.1:\d+/, 'ws://127.0.0.1:9222');
}
const bws = new WebSocket(browserWs);
await new Promise((res, rej) => { bws.onopen = res; bws.onerror = rej; });
let seq=0; const pend=new Map();
bws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(!m.id)return; const p=pend.get(m.id); if(p){pend.delete(m.id);p(m);}};
const bsend=(method,params={})=>new Promise(res=>{const id=++seq;pend.set(id,res);bws.send(JSON.stringify({id,method,params}));});
const r=await bsend('Target.getTargets');
const list=(r.result?.targetInfos||[]).filter(t=>t.type==='page').map(t=>({id:t.targetId,title:t.title,url:t.url,attached:t.attached,openerId:t.openerId}));
console.log(JSON.stringify({browserWs: browserWs.replace(/devtools\/browser\/.*/,'devtools/browser/...'),count:list.length,pages:list},null,2));
bws.close();