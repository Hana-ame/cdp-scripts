import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 8000, isolated: true });
const h = attach(p);
try {
  for (const q of ['状态 A：IDLE','IDLE','状态 A','FSM']) {
    const ok=await h.focus(q); await sleep(300);
    console.log('q=',q,'ok=',ok,'url=',await p.evalv('location.href'));
    if(ok){ console.log('node?', await p.evalv(`!!document.querySelector('.react-flow__node[data-id="fsm-idle"]')`)); }
  }
  console.log('bodyStart', (await p.evalv('document.body.innerText')).slice(0,400));
  console.log('errors', JSON.stringify(p.errors));
} finally { await p.close(); }
