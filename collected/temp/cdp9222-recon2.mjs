import fs from 'node:fs';
const log = fs.readFileSync('C:\\Users\\<user>\\DoubaoWork\\chats\\2026-12-17\\new-chat-1\\edge-cdp-daemon-cpp-v2-9222.log','utf8');
const m = log.match(/connecting (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[0-9a-f-]+)/);
if (!m) { console.log('NO_BROWSER_WS'); process.exit(1); }
const browserWs = m[1].replace(/^ws:\/\/127\.0\.0\.1:\d+/, 'ws://127.0.0.1:9222');
const bws = new WebSocket(browserWs);
await new Promise((res, rej) => { bws.onopen = res; bws.onerror = rej; });
let seq=0; const pend=new Map();
bws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(!m.id)return; const p=pend.get(m.id); if(p){pend.delete(m.id);p(m);}};
const bsend=(method,params={})=>new Promise(res=>{const id=++seq;pend.set(id,res);bws.send(JSON.stringify({id,method,params}));});
const ctx=await bsend('Target.createBrowserContext',{disposeOnDetach:true});
const browserContextId=ctx.result.browserContextId;
const t=await bsend('Target.createTarget',{url:'http://localhost:8787/',browserContextId});
const targetId=t.result.targetId;
await new Promise(r=>setTimeout(r,500));
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
let pseq=0; const ppend=new Map(); const errors=[]; const bad=[];
ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);
 if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.text||'exception');
 if(m.method==='Runtime.consoleAPICalled' && m.params.type==='error') errors.push(m.params.args?.map(a=>a.value||a.description).join(' '));
 if(m.method==='Network.responseReceived' && m.params.response.status>=400) bad.push({status:m.params.response.status,url:m.params.response.url});
 if(!m.id)return; const p=ppend.get(m.id); if(p){ppend.delete(m.id);p(m);} };
const send=(method,params={})=>new Promise(res=>{const id=++pseq;ppend.set(id,res);ws.send(JSON.stringify({id,method,params}));});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const evalv=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text); return r.result?.result?.value;};
await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
await sleep(4500);
const data=await evalv(`(() => {
 const nodes=[...document.querySelectorAll('.react-flow__node')].map(n=>({
   id:n.getAttribute('data-id'),
   label:(n.innerText||'').split('\\n').filter(Boolean).slice(0,3).join(' | ').slice(0,90),
   buttons:[...n.querySelectorAll('button')].filter(b=>!b.hasAttribute('title')).map(b=>(b.textContent||'').trim()).filter(Boolean),
   inputs:n.querySelectorAll('input:not([type=range]):not([type=checkbox]),textarea').length,
   ranges:n.querySelectorAll('input[type=range]').length,
   checks:n.querySelectorAll('input[type=checkbox]').length,
   selects:n.querySelectorAll('select').length,
 }));
 return {title:document.title, bundle:[...document.scripts].map(s=>s.src).find(s=>s.includes('/assets/index-')), nodeCount:nodes.length, nodes};
})()`);
data.errors = errors; data.bad = bad;
console.log(JSON.stringify(data,null,2));
await bsend('Target.disposeBrowserContext',{browserContextId}).catch(()=>{});
process.exit(0);