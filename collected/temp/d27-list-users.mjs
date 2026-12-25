const uuid='<UUID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/browser/${uuid}`);
let id=0; const pending=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res; ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++id; pending.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
for (const url of ['file:///C:/Users/']) {
  const t=await send('Target.createTarget',{url,background:true});
  const tid=t.result?.targetId; console.log('TAB',tid);
  await new Promise(r=>setTimeout(r,1500));
  const ws2=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${tid}`); let i2=0; const p2=new Map(); ws2.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&p2.has(m.id)){p2.get(m.id)(m);p2.delete(m.id);}}; await new Promise((res,rej)=>{ws2.onopen=res;ws2.onerror=rej;});
  const s2=(method,params={})=>new Promise(res=>{const ii=++i2; p2.set(ii,res); ws2.send(JSON.stringify({id:ii,method,params}));});
  const r=await s2('Runtime.evaluate',{expression:`JSON.stringify({href:location.href,title:document.title,len:document.body.innerText.length,text:document.body.innerText.slice(0,1500)})`,returnByValue:true});
  console.log(r.result?.result?.value); ws2.close();
  await send('Target.closeTarget',{targetId:tid});
}
ws.close();
