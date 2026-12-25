import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  await h.focus('状态 A：IDLE'); await h.closeInspector(); await sleep(500);
  const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-idle"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('启动')); const rr=b.getBoundingClientRect(); const x=rr.x+rr.width/2,y=rr.y+rr.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),txt:b.innerText,nodeRect:n.getBoundingClientRect().toJSON()};})()`);
  out.click=r; await p.clickAt(r.x,r.y); await sleep(1600);
  out.idleAfter=await p.evalv(`document.querySelector('.react-flow__node[data-id="fsm-idle"]')?.innerText`);
  await h.focus('状态 B：RUNNING'); await h.closeInspector(); await sleep(400);
  out.runningAfter=await p.evalv(`document.querySelector('.react-flow__node[data-id="fsm-running"]')?.innerText`);
  await h.focus('状态机监视器'); await h.closeInspector(); await sleep(400);
  out.monitorAfter=await p.evalv(`document.querySelector('.react-flow__node[data-id="fsm-monitor"]')?.innerText`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally{await p.close();}