const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r.result?.result?.value;};
for(let i=1;i<=40;i++){
  await sleep(5000);
  const st=await ev(`(()=>{const txt=e=>(e?.innerText||'').trim(); const resp=[...document.querySelectorAll('model-response')].map(txt).filter(Boolean); const last=resp[resp.length-1]||''; const body=document.body.innerText; const thinking=/正在深入思考|正在思考|正在生成|Stop response|停止回答/.test(body); return JSON.stringify({t:${i}*5,respCount:resp.length,lastLen:last.length,lastTail:last.slice(-1200),thinking,hasPass:/通过，?无新增阻塞缺陷|导入代码复核通过/.test(last),hasFail:/阻塞缺陷|存在问题|修复建议/.test(last.slice(-1500)),bodyTail:body.slice(-300)});})()`);
  const p=JSON.parse(st);
  if(i%2===0 || p.hasPass || !p.thinking) console.log('POLL',JSON.stringify({t:p.t,respCount:p.respCount,lastLen:p.lastLen,thinking:p.thinking,hasPass:p.hasPass}));
  if(p.hasPass || (!p.thinking && p.lastLen>200 && i>=3)){
    console.log('FINAL',JSON.stringify(p,null,2));
    break;
  }
}
ws.close();