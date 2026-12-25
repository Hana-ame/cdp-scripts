import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/demo', { wait: 8000, isolated: true });
const h = attach(p);
try {
  const ok=await h.focus('拖动条'); await sleep(600);
  const info=await p.evalv(`(()=>{const ns=[...document.querySelectorAll('.react-flow__node')]; return {n:ns.length, ids:ns.map(n=>n.getAttribute('data-id')), has:!!document.querySelector('.react-flow__node[data-id="demo-slider-node"]'), html:document.querySelector('.react-flow__node[data-id="demo-slider-node"]')?.outerHTML.slice(0,1200)};})()`);
  console.log('ok',ok, JSON.stringify(info,null,2));
  await h.closeInspector(); await sleep(300);
  const info2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]'); return {has:!!n, txt:n?.innerText.slice(0,200), inputs:n?[...n.querySelectorAll('input')].map(e=>({t:e.type,r:e.getBoundingClientRect().toJSON()})):[]};})()`);
  console.log(JSON.stringify(info2,null,2));
} finally { await p.close(); }
