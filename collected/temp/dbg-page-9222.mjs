import { openPage } from './cdp9222-lib.mjs';
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:7000,isolated:true});
try{ console.log(await p.evalv(`JSON.stringify({href:location.href,nodes:document.querySelectorAll('.react-flow__node').length,body:document.body.innerText.slice(0,600),errors:window.__err||null})`)); console.log('errors',p.errors,'bad',p.bad); } finally { await p.close(); }
