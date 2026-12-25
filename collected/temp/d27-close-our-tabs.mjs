const uuid='<UUID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/browser/${uuid}`);
let id=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const ts=await send('Target.getTargets');
for(const t of ts.result.targetInfos){ if(t.type==='page' && (t.targetId==='<TARGET_ID>'||t.targetId==='<TARGET_ID>'||t.url.startsWith('file:///C:/Users/<user>/Downloads')||t.url==='https://gemini.google.com/app/<CHAT_ID>'&&t.targetId!=='<TARGET_ID>')){
   // 只关我们自己创建的两个：B2CE... / C671...
   if(t.targetId==='<TARGET_ID>'||t.targetId==='<TARGET_ID>'){ const r=await send('Target.closeTarget',{targetId:t.targetId}); console.log('CLOSED',t.targetId,t.url.slice(0,60),JSON.stringify(r.result)); }
 }}
ws.close();
