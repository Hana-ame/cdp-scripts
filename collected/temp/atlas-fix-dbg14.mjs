import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h = attach(p);
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`!!document.querySelector('.react-flow__node[data-id="fsm-idle"]')`)) break; await sleep(1000); }
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`);
  await sleep(500);
  await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'状态 A：IDLE'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await sleep(700);
  await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const row=[...root.querySelectorAll('button')].find(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); row.click();})()`);
  await sleep(3000);
  // close inspector if opened
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(500);
  console.log('info', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-idle"]'); const nr=n.getBoundingClientRect(); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('▶ 启动')); const r=b.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {node:{x:nr.x,y:nr.y,w:nr.width,h:nr.height}, btn:{x:r.x,y:r.y,w:r.width,h:r.height}, topOk:!!t&&(t===b||b.contains(t)), top:t?t.tagName+'.'+String(t.className).slice(0,50):null};})()`)));
  console.log('idleBefore', await h.nodeText('fsm-idle'));
  const info=JSON.parse(await p.evalv(`JSON.stringify((()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-idle"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('▶ 启动')); const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})())`));
  await p.clickAt(info.x, info.y); await sleep(2500);
  console.log('idleAfter', await h.nodeText('fsm-idle'));
  console.log('runningAfter', await h.nodeText('fsm-running'));
  console.log('monitorAfter', await h.nodeText('fsm-monitor'));
  console.log('errors', JSON.stringify(p.errors));
} finally { await p.close(); }
