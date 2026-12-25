import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 8000, isolated: true });
const h = attach(p);
const text=async(id)=>p.evalv(`document.querySelector('.react-flow__node[data-id="${id}"]')?.innerText`);
try {
  await h.focus('拖动条'); await sleep(500); await h.closeInspector(); await sleep(400);
  const sr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]'); const e=n?.querySelector('input[type=range]'); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(sr.x,sr.y); await p.key('ArrowRight','ArrowRight'); await sleep(2500);
  await h.focus('交互控件下游实时监视器'); await sleep(700);
  console.log('monitor', JSON.stringify(await text('demo-controls-monitor')));
  await h.closeInspector(); await sleep(200);
  await h.focus('交互控件下游实时监视器'); await sleep(500);
  const tab=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim().startsWith('高级')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,text:b.innerText};})()`);
  if(tab){await p.clickAt(tab.x,tab.y); await sleep(600);}
  const logs=await p.evalv(`(()=>{const t=document.body.innerText; const i=t.indexOf('运行日志'); return i>=0?t.slice(i, i+1200):'';})()`);
  console.log('logs', JSON.stringify(logs));
  console.log('errors', JSON.stringify(p.errors));
} finally { await p.close(); }
