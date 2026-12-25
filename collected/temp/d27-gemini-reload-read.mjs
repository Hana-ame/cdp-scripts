const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res; ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.bringToFront'); await send('Page.reload',{ignoreCache:true});
await new Promise(r=>setTimeout(r,8000));
const r=await send('Runtime.evaluate',{expression:`JSON.stringify({href:location.href,title:document.title,bodyLen:document.body.innerText.length,body:document.body.innerText.slice(-1800),ql:document.querySelectorAll('.ql-editor').length})`,returnByValue:true});
console.log(r.result?.result?.value); ws.close();
