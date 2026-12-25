const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:19222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
await send('Runtime.enable'); await send('Page.bringToFront');
for(let i=0;i<6;i++){await sleep(2500); console.log(i,await ev(`JSON.stringify({title:document.title,url:location.href,len:document.body.innerText.length,body:document.body.innerText.slice(0,1200),hasEditor:!!document.querySelector('.ql-editor[contenteditable="true"]'),hasPanel:!!document.querySelector('#tm-opt-github-panel'),buttons:[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>(b.innerText||b.getAttribute('aria-label')||'').trim()).filter(Boolean).slice(0,30)})`));}
ws.close();
