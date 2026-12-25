import fs from 'node:fs';
const targetId='<TARGET_ID>';
const text=fs.readFileSync('C:\\Users\\<user>\\AppData\\Local\\Temp\\gemini-atlas-prompt-round6.txt','utf8');
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
await send('Page.bringToFront'); await sleep(300);
// confirm attachment chips present before typing
console.log('PRE', await ev(`(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); const inp=el?.closest('input-area-v2, input-container, form')||document.body; const chips=[...document.querySelectorAll('new-file-preview-file')].filter(e=>e.getBoundingClientRect().width>0).map(e=>(e.innerText||'').trim().slice(0,50)); return JSON.stringify({hasEditor:!!el,chips});})()`));
await ev(`(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); el.focus(); const r=document.createRange(); r.selectNodeContents(el); const s=getSelection(); s.removeAllRanges(); s.addRange(r); return 'selected';})()`);
await send('Input.insertText',{text});
await sleep(1000);
console.log('POST', await ev(`(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); const txt=(el?.innerText||''); const chips=[...document.querySelectorAll('new-file-preview-file')].filter(e=>e.getBoundingClientRect().width>0).map(e=>(e.innerText||'').trim().slice(0,50)); const btns=[...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect(); return r.width>0&&r.height>0;}).map(b=>({t:(b.innerText||'').trim().slice(0,20),aria:b.getAttribute('aria-label')||'',title:b.title||'',cls:b.className.toString().slice(0,60)})).filter(x=>/发送|send|提交/i.test(x.t+x.aria+x.title+x.cls)); return JSON.stringify({len:txt.length,head:txt.slice(0,80),tail:txt.slice(-100),chips,btns});})()`));
ws.close();