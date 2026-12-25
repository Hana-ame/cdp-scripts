import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await h.focus('任务清单'); await sleep(400); await h.closeInspector(); await sleep(400);
  const before=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); return [...n.querySelectorAll('[role=checkbox]')].map(e=>({text:(e.innerText||'').trim(),checked:e.getAttribute('aria-checked')}));})()`);
  const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); const e=[...n.querySelectorAll('[role=checkbox]')].find(e=>(e.innerText||'').includes('勾选任意待办')); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(r.x,r.y); await sleep(2000);
  const after=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); return [...n.querySelectorAll('[role=checkbox]')].map(e=>({text:(e.innerText||'').trim(),checked:e.getAttribute('aria-checked')}));})()`);
  const agg=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-aggregator"]'); return n?n.innerText:null;})()`);
  console.log(JSON.stringify({before,after,agg,errors:p.errors,bad:p.bad.slice(0,5)},null,2));
}finally{await p.close();}
