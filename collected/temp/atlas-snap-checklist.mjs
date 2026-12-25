import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await h.focus('任务清单'); await sleep(400); await h.closeInspector(); await sleep(400);
  console.log(JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); return {html:n.innerHTML.slice(0,2500), els:[...n.querySelectorAll('[role],input,button,label')].map(e=>({tag:e.tagName,role:e.getAttribute('role'),type:e.type,aria:e.getAttribute('aria-label'),text:(e.innerText||'').slice(0,40),cls:String(e.className).slice(0,80)})).slice(0,20)};})()`),null,2));
}finally{await p.close();}
