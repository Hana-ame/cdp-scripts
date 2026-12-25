import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 8000, isolated: true });
const h = attach(p);
try {
  await h.focus('拖动条'); await sleep(500); await h.closeInspector(); await sleep(300);
  console.log('sliderText', JSON.stringify((await p.evalv(`document.querySelector('.react-flow__node[data-id="demo-slider-node"]')?.innerText`))));
  console.log('scriptReqs', JSON.stringify(p.requests.filter(r=>r.url.includes('/api/script')||r.url.includes('/fn')).slice(-10)));
  console.log('errors', JSON.stringify(p.errors)); console.log('bad', JSON.stringify(p.bad.slice(0,5)));
} finally { await p.close(); }
