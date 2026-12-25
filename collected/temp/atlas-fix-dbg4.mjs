import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 9000, isolated: true });
try {
  console.log(JSON.stringify(await p.evalv(`(()=>{const ns=[...document.querySelectorAll('.react-flow__node')]; return {nodes:ns.length, edges:document.querySelectorAll('.react-flow__edge').length, ids:ns.map(n=>n.getAttribute('data-id')).slice(0,40), status:document.body.innerText.slice(-150)};})()`),null,2));
  console.log('errors', JSON.stringify(p.errors)); console.log('bad', JSON.stringify(p.bad.slice(0,5)));
} finally { await p.close(); }
