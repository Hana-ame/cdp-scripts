const list=await (await fetch('http://127.0.0.1:19222/json/list')).json();
const t=list.find(x=>x.type==='page'&&x.url.includes('gemini.google.com'));
const ws=new WebSocket(`ws://127.0.0.1:19222/devtools/page/${t.id}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}}; await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r.result?.result?.value;};
for(let i=0;i<5;i++){await new Promise(r=>setTimeout(r,2000)); console.log(i,await ev(`JSON.stringify({url:location.href,len:document.body?document.body.innerText.length:-1,body:(document.body?document.body.innerText:'').slice(0,700),hasPanel:!!document.querySelector('#tm-opt-github-panel')})`));}
ws.close();
