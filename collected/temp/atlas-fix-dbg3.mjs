import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/demo', { wait: 10000, isolated: true });
try {
  console.log(JSON.stringify(await p.evalv(`(()=>{const vp=document.querySelector('.react-flow__viewport'); const rf=document.querySelector('.react-flow'); const root=document.getElementById('root'); return {nodes:document.querySelectorAll('.react-flow__node').length, edges:document.querySelectorAll('.react-flow__edge').length, hasRf:!!rf, hasVp:!!vp, transform:vp?.style.transform, htmlLen:root?.innerHTML.length, tail:document.body.innerText.slice(-500), lsKeys:Object.keys(localStorage), ssKeys:Object.keys(sessionStorage)};})()`),null,2));
  console.log('req', JSON.stringify(p.requests.filter(r=>r.url.includes('/api/')).slice(-20),null,2));
  console.log('errors', JSON.stringify(p.errors)); console.log('bad', JSON.stringify(p.bad.slice(0,10)));
} finally { await p.close(); }
