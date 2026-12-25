const targetId='<TARGET_ID>';
const url='https://gemini.google.com/app/<CHAT_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await send('Page.bringToFront');
console.log('BEFORE', await ev('location.href'));
await send('Page.navigate',{url});
await sleep(9000);
for(let i=0;i<8;i++){
  const st=await ev(`(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); const txt=e=>e?(e.innerText||e.textContent||'').trim():null; const msgs=[...document.querySelectorAll('user-query, model-response, message-content')].map(e=>txt(e)).filter(Boolean).slice(-4).map(s=>s.slice(0,500)); return JSON.stringify({title:document.title,url:location.href,editor:el?txt(el).slice(0,300):null,msgs,bodyTail:document.body.innerText.slice(-500)});})()`);
  console.log('STATE',i,st);
  const p=JSON.parse(st);
  if(p.url.includes('<CHAT_ID>') && p.editor) break;
  await sleep(2000);
}
ws.close();