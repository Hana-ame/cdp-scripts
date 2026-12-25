import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/',{wait:9000});
console.log('auth',await p.evalv(`fetch('/api/auth/status?room=atlas-main').then(r=>r.text())`));
await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title&&b.title.startsWith('定位')); if(b) b.click();})()`);
await p.sleep(300); await p.typeText('demo-slider-node'); await p.sleep(600); await p.key('Enter','Enter'); await p.sleep(3500);
console.log(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]');return n?{text:n.innerText,html:n.innerHTML.includes('range')||n.innerHTML.match(/slider/gi)?.length}:null})()`));
console.log('ERR',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);
