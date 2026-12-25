import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 8000, isolated: true });
const h = attach(p);
try {
  const ok=await h.focus('状态 A：IDLE'); await sleep(700);
  console.log('focus',ok);
  console.log('hasInspector', await p.evalv(`!!document.querySelector('button[title="关闭编辑面板"]')`));
  console.log('beforeClose', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-idle"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('▶ 启动')); const r=b.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {rect:r.toJSON(), top:t?t.tagName+'.'+String(t.className).slice(0,50):null, inner:(t?.innerText||'').slice(0,40)};})()`)));
  await h.closeInspector(); await sleep(500);
  console.log('afterClose', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-idle"]'); const nr=n.getBoundingClientRect(); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('▶ 启动')); const r=b.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {node:nr.toJSON(), rect:r.toJSON(), top:t?t.tagName+'.'+String(t.className).slice(0,60):null, topTxt:(t?.innerText||'').slice(0,60)};})()`)));
  console.log('errors', JSON.stringify(p.errors));
} finally { await p.close(); }
