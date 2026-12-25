const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r.result?.result?.value;};
console.log(await ev(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const el=document.querySelector('.ql-editor[contenteditable="true"]'); const composer=el?.closest('input-area-v2, input-container, form, [class*=input-area]'); const root=composer||document; const atts=[...root.querySelectorAll('gem-attachment-content, .gem-attachment-content, [class*=attachment], new-file-preview-file, [class*=preview]')].filter(vis).map(e=>({tag:e.tagName,cls:e.className.toString().slice(0,100),txt:(e.innerText||'').replace(/\\s+/g,' ').trim().slice(0,120)})); return JSON.stringify({composerTag:composer?.tagName, atts, editorTextLen:(el?.innerText||'').length, sendBtn:!![...document.querySelectorAll('button[aria-label="发送"]')].find(vis)},null,2);})()`));
ws.close();