const uuid='<UUID>';
const url='https://gemini.google.com/app/<CHAT_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/browser/${uuid}`);
let id=0; const pending=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m); pending.delete(m.id);}};
ws.onerror=e=>{console.error('WS ERR',e.message||e); process.exit(1);};
await new Promise(r=>ws.onopen=r);
const send=(method,params={})=>new Promise(res=>{const i=++id; pending.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
const created=await send('Target.createTarget',{url,background:true});
const tid=created.result.targetId;
console.log('TARGET',tid);
await new Promise(r=>setTimeout(r,6000));
let text='';
for(let i=0;i<15;i++){
  const r=await fetch(`http://127.0.0.1:9222/json/list`).then(x=>x.json()).catch(()=>[]);
  // use ws page eval instead
  const ws2=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${tid}`);
  await new Promise((res,rej)=>{ws2.onopen=res; ws2.onerror=rej;});
  let i2=0; const p2=new Map(); ws2.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&p2.has(m.id)){p2.get(m.id)(m);p2.delete(m.id);}};
  const s2=(method,params={})=>new Promise(res=>{const ii=++i2; p2.set(ii,res); ws2.send(JSON.stringify({id:ii,method,params}));});
  const ev=await s2('Runtime.evaluate',{expression:`({url:location.href,title:document.title,text:document.body.innerText.slice(-4000)})`,returnByValue:true});
  text=ev.result?.result?.value||{};
  ws2.close();
  if(text.text && text.text.length>100 && !text.text.includes('正在加载')) break;
  await new Promise(r=>setTimeout(r,2000));
}
console.log(JSON.stringify(text,null,2));
await send('Target.closeTarget',{targetId:tid});
ws.close();
