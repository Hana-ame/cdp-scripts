import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000});
console.log('AUTH',await p.evalv(`fetch('/api/auth/status?room=atlas-e2e-20261225').then(r=>r.text())`));
console.log('BODY',await p.evalv(`document.body.innerText.slice(-200)`));
console.log('hasTpl',await p.evalv(`document.body.innerText.includes('控件模板')`));
await p.close(); process.exit(0);
