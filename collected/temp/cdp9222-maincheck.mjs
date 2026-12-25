import {openPage} from './cdp9222-lib.mjs';
import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/',{wait:10000});
const h=attach(p);
console.log('body has strength?', await p.evalv(`document.body.innerText.includes('强度')`));
const ok=await h.focus('demo-slider-node'); console.log('focus',ok, 'scale', await p.evalv(`document.querySelector('.react-flow__viewport').style.transform`));
console.log('TEXT', (await h.nodeText('demo-slider-node'))?.replace(/\n+/g,' | ').slice(0,300));
console.log('ERR',p.errors,'BAD',p.bad.slice(0,3));
await p.close(); process.exit(0);
