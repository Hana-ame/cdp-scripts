import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/demo', { wait: 8000, isolated: true });
try {
  console.log('url', await p.evalv('location.href'));
  console.log('html', (await p.evalv('document.body.innerText')).slice(0,500));
  console.log('nodes', await p.evalv(`document.querySelectorAll('.react-flow__node').length`));
  console.log('errors', JSON.stringify(p.errors));
  console.log('bad', JSON.stringify(p.bad.slice(0,10)));
} finally { await p.close(); }
