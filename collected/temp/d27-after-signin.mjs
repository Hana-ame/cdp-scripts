const list=await (await fetch('http://127.0.0.1:19222/json/list')).json();
const t=list.find(x=>x.type==='page'&&(x.url.includes('accounts.google.com')||x.url.includes('gemini.google.com')));
console.log('TARGET',t.id,t.url);
const ws=new WebSocket(`ws://127.0.0.1:19222/devtools/page/${t.id}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}}; await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
await new Promise(r=>setTimeout(r,1500));
const r=await send('Runtime.evaluate',{expression:`JSON.stringify({url:location.href,title:document.title,body:document.body.innerText.slice(0,900),inputs:[...document.querySelectorAll('input')].map(i=>({type:i.type,name:i.name,id:i.id,ph:i.placeholder,val:i.value,vis:i.getBoundingClientRect().width>0}))})`,returnByValue:true}); console.log(r.result?.result?.value||JSON.stringify(r).slice(0,500));
ws.close();
