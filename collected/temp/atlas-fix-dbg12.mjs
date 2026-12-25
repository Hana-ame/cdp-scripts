import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h = attach(p);
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`!!document.querySelector('.react-flow__node[data-id="fsm-idle"]')`)) break; await sleep(1000); }
  console.log('nodes', await p.evalv(`document.querySelectorAll('.react-flow__node').length`));
  let ok=false; for(let i=0;i<4&&!ok;i++){ await p.evalv(`(()=>{const b=[...document.querySelectorAll('div.fixed')]; if(b.length) { const btn=[...b[0].querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='关闭'); if(btn) btn.click(); }})()`); ok=await h.focus('状态 A：IDLE'); await sleep(600); }
  console.log('focus',ok);
  if(ok){
    await h.closeInspector(); await sleep(500);
    const info = await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-idle"]'); if(!n)return {noNode:true}; const nr=n.getBoundingClientRect(); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('▶ 启动')); if(!b)return {noBtn:true}; const r=b.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {node:{x:nr.x,y:nr.y,w:nr.width,h:nr.height}, btn:{x:r.x,y:r.y,w:r.width,h:r.height}, top:t?t.tagName+'.'+String(t.className).slice(0,60):null, topIsBtn:!!t&&(t===b||b.contains(t)), topTxt:(t?.innerText||'').slice(0,40)};})()`);
    console.log('info', JSON.stringify(info));
    if(info.topIsBtn){ await p.clickAt(info.btn.x+info.btn.w/2, info.btn.y+info.btn.h/2); await sleep(2500); }
    console.log('idleAfter', await h.nodeText('fsm-idle'));
  }
  console.log('errors', JSON.stringify(p.errors));
} finally { await p.close(); }
