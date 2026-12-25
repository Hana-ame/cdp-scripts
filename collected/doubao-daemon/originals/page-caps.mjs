// page-caps.mjs — what browser-level methods work over daemon page WS
const DAEMON = 9222;
const UUID = '/devtools/browser/<UUID>';
function c(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const pend=new Map();const st={send(m,p={}){return new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);r({TIMEOUT:1});}},4000);});},close(){ws.close();}};ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};ws.onopen=()=>res(st);ws.onerror=()=>rej(new Error('ws err'));});}
const b=await c(`ws://127.0.0.1:${DAEMON}${UUID}`);
const t=(await b.send('Target.getTargets')).result.targetInfos.find(x=>x.type==='page'&&x.url.includes('gemini.google.com/app/<CHAT_ID>'));
const p=await c(`ws://127.0.0.1:${DAEMON}/devtools/page/${t.targetId}`);
for (const m of ['Browser.getVersion','Target.getTargets','Target.createBrowserContext','SystemInfo.getInfo']) {
  const r = await p.send(m,{});
  console.log(m, '->', r.error ? 'ERR '+JSON.stringify(r.error).slice(0,120) : 'OK '+JSON.stringify(r.result).slice(0,100));
}
console.log('after page ws — browser client events:', b.msgs ? '' : '');
p.close(); b.close(); setTimeout(()=>process.exit(0),200);