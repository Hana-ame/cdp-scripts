const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:19222/devtools/page/${targetId}`);
let seq=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
await send('Runtime.enable'); await send('Page.bringToFront');
for(let i=0;i<5;i++){ await sleep(2000); console.log(i, await ev(`JSON.stringify({ready:document.readyState,title:document.title,url:location.href,bodyLen:document.body?document.body.innerText.length:-1,htmlLen:document.documentElement.innerHTML.length,body:(document.body?document.body.innerText:'').slice(0,400),hasPanel:!!document.querySelector('#tm-opt-github-panel')})`)); }
ws.close();
