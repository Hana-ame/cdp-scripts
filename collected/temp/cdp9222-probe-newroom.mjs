import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/room/atlas-e2e-20261225',{wait:9500});
console.log(JSON.stringify(await p.evalv(`(()=>({url:location.href,title:document.title,nodes:document.querySelectorAll('.react-flow__node').length,auth:window.__atlasAuth??null,text:document.body.innerText.slice(0,250)}))()`)));
console.log('authapi',await p.evalv(`fetch('/api/auth/status?room=atlas-e2e-20261225').then(r=>r.text())`));
console.log('ERR',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);
