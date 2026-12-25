const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r.result?.result?.value;};
for(let i=0;i<6;i++){
  await sleep(5000);
  console.log('T+'+(i+1)*5, await ev(`(()=>{const t=document.body.innerText; return JSON.stringify({ready:document.readyState,title:document.title,len:t.length,tail:t.slice(-300),ql:document.querySelectorAll('.ql-editor').length,msgs:document.querySelectorAll('user-query, model-response, message-content').length});})()`));
}
ws.close();