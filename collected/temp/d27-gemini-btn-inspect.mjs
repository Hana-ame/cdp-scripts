const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r.result?.result?.value;};
console.log('BTN', await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='收起旧对话'); if(!b)return 'none'; return b.outerHTML.slice(0,500)+' PARENT='+b.parentElement.outerHTML.slice(0,300);})()`));
console.log('LS', await ev(`JSON.stringify(Object.entries(localStorage).filter(([k])=>/tm|old|oldconv|collapse/i.test(k)).slice(0,30))`));
console.log('MAIN', await ev(`(()=>{const m=document.querySelector('main')||document.querySelector('[role=main]')||document.querySelector('chat-window')||document.querySelector('chat-app'); return JSON.stringify({main:m?m.outerHTML.slice(0,1000):null, roots:[...document.body.children].map(e=>e.tagName+'#'+e.id+'.'+e.className).slice(0,15)});})()`));
const pos=await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='收起旧对话'); const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`);
const p=JSON.parse(pos); console.log('POS',pos);
if(p.x){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y});await send('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1}); await sleep(1500); console.log('AFTERCLICK', await ev(`JSON.stringify({bodyLen:document.body.innerText.length,msgs:document.querySelectorAll('user-query, model-response').length,htmlLen:document.body.innerHTML.length})`));}
ws.close();