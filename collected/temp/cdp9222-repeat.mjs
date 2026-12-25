const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq=0; const pend=new Map(); const reqs=[]; const byId=new Map();
ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);
 if(m.method==='Network.requestWillBeSent' && /\/fn\//.test(m.params.request.url)){ const r={url:m.params.request.url.split('8787')[1],method:m.params.request.method,bytes:(m.params.request.postData||'').length}; reqs.push(r); byId.set(m.params.requestId,r); }
 if(m.method==='Network.responseReceived' && byId.has(m.params.requestId)){ byId.get(m.params.requestId).status=m.params.response.status; }
 if(!m.id)return; const p=pend.get(m.id); if(p){pend.delete(m.id);p(m);} };
const send=(method,params={})=>new Promise(res=>{const id=++seq;pend.set(id,res);ws.send(JSON.stringify({id,method,params}));});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const evalv=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r?.result?.result?.value;};
await send('Runtime.enable'); await send('Network.enable');
for(let i=0;i<5;i++){
 const start=reqs.length;
 await evalv(`(() => { const bs=[...document.querySelectorAll('[data-id="node-lore-north"] button')].filter(x=>(x.textContent||'').trim()==='新按钮'); bs[0]?.click(); return true; })()`);
 await sleep(900);
 console.log('CLICK',i+2,JSON.stringify(reqs.slice(start)));
}
const out=await evalv(`(() => { const t=document.body.innerText; const i=t.indexOf('运行日志'); return {head:t.slice(i,i+80).split('全部')[0], tail:t.split('复制 JSON')[0].slice(-220)}; })()`);
console.log('LOG',JSON.stringify(out));
ws.close(); process.exit(0);
