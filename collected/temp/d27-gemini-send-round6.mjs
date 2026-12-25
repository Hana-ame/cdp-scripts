const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
await send('Page.bringToFront'); await sleep(300);
const pt=JSON.parse(await ev(`(()=>{const b=[...document.querySelectorAll('button[aria-label="发送"]')].find(b=>b.getBoundingClientRect().width>0); if(!b)return 'null'; const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,dis:b.disabled});})()`));
console.log('SEND_BTN',JSON.stringify(pt));
if(!pt||pt.dis){ console.log('ABORT no enabled send button'); process.exit(2); }
await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:pt.x,y:pt.y,button:'none'});
await send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1});
await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1});
for(let i=1;i<=12;i++){
  await sleep(2000);
  const st=await ev(`(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); const txt=e=>(e?.innerText||'').trim(); const msgs=[...document.querySelectorAll('user-query, model-response, message-content')].map(e=>txt(e)).filter(Boolean); const last=msgs.slice(-3).map(s=>s.slice(0,240)); const atts=[...document.querySelectorAll('.attachment-preview-wrapper')].filter(e=>e.getBoundingClientRect().width>0).length; const thinking=/正在思考|正在深入思考|思考中|显示思路|Stop response|停止回答/.test(document.body.innerText); return JSON.stringify({t:${i}*2,editorLen:(el?.innerText||'').length,msgCount:msgs.length,hasEc:document.body.innerText.includes('ec1857d'),atts,thinking,last,bodyTail:document.body.innerText.slice(-260)});})()`);
  console.log('STATE',st);
  const p=JSON.parse(st);
  if(p.hasEc && p.editorLen===0 && i>=2) break;
}
ws.close();