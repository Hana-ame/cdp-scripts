import fs from 'node:fs';
const lines=fs.readFileSync('C:\\Users\\<user>\\AppData\\Local\\Microsoft\\Edge\\User Data\\DevToolsActivePort','utf8').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const bws=new WebSocket('ws://127.0.0.1:9222'+lines[1]); await new Promise((res,rej)=>{bws.onopen=res;bws.onerror=rej;});
let seq=0; const pend=new Map(); bws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const bsend=(method,params={})=>new Promise(res=>{const id=++seq;pend.set(id,res);bws.send(JSON.stringify({id,method,params}));});
const list=await bsend('Target.getTargets');
for(const t of list.result.targetInfos.filter(t=>t.type==='page')){
  const ws=new WebSocket('ws://127.0.0.1:9222/devtools/page/'+t.targetId);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  let i=0; const pm=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pm.has(m.id)){pm.get(m.id)(m);pm.delete(m.id);}};
  const send=(method,params={})=>new Promise(res=>{const id=++i;pm.set(id,res);ws.send(JSON.stringify({id,method,params}));});
  const r=await send('Runtime.evaluate',{expression:`JSON.stringify({vis:document.visibilityState,outer:[outerWidth,outerHeight],inner:[innerWidth,innerHeight],focus:document.hasFocus()})`,returnByValue:true});
  const v=r.result?.result?.value||JSON.stringify(r);
  console.log(t.targetId.slice(0,8), t.url.slice(0,70), v);
  ws.close();
}
bws.close();