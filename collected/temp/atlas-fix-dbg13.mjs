import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`!!document.querySelector('.react-flow__node[data-id="fsm-idle"]')`)) break; await sleep(1000); }
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`);
  await sleep(500);
  await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'状态 A：IDLE'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await sleep(700);
  console.log('rows', JSON.stringify(await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; return [...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')).map(b=>b.innerText.slice(0,120));})()`)));
  console.log('rowsAll', JSON.stringify(await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; return [...root.querySelectorAll('button')].map(b=>b.innerText.slice(0,80)).filter(Boolean).slice(0,20);})()`)));
} finally { await p.close(); }
