import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const p = await openPage('http://127.0.0.1:8787/demo', { wait: 6000, isolated: true });
const h = attach(p);
try {
  for (const [q,id] of [['拖动条','demo-slider-node'],['Markdown','eg-markdown-buttons'],['状态机监视器','fsm-monitor'],['全能控件','eg-all-in-one']]) {
    await h.focus(q);
    const txt = await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
    console.log('===', id, '===\n' + (txt||'').slice(0,700));
  }
  console.log('errors', JSON.stringify(p.errors));
  console.log('bad', JSON.stringify(p.bad.slice(0,5)));
} finally { await p.close(); }
