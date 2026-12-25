const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r.result?.result?.value;};
console.log(await ev(`(()=>{const m=document.querySelector('main'); const tags={}; for(const e of m.querySelectorAll('*')){const t=e.tagName; tags[t]=(tags[t]||0)+1;} const top=[...m.children].map(e=>e.tagName+':'+((e.innerText||'').trim().slice(0,60))); const cands=[...m.querySelectorAll('*')].filter(e=>/chat-window|conversation|response|message|user-query/i.test(e.tagName)).slice(0,30).map(e=>e.tagName+'#'+e.className.slice(0,60)+' len='+((e.innerText||'').length)); return JSON.stringify({mainText:m.innerText.slice(0,800), mainTextLen:m.innerText.length, top, cands, tags},null,2);})()`));
console.log('RES', await ev(`JSON.stringify(performance.getEntriesByType('resource').filter(r=>/batchexecute|Generate|app\\//i.test(r.name)).slice(-10).map(r=>({n:r.name.slice(0,140),dur:Math.round(r.duration),size:r.transferSize})))`));
ws.close();