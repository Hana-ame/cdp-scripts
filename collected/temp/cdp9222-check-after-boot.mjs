import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9500});
console.log('AUTH',await p.evalv(`fetch('/api/auth/status?room=atlas-e2e-20261225').then(r=>r.text())`));
console.log('PAGE',JSON.stringify(await p.evalv(`(()=>({nodes:document.querySelectorAll('.react-flow__node').length,body:document.body.innerText.slice(0,160),badge:document.body.innerText.slice(-300)}))()`)));
console.log('ERR',p.errors,'BAD',p.bad.slice(0,5));
await p.close(); process.exit(0);
