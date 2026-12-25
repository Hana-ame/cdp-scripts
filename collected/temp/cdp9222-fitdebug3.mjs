import {openPage} from './cdp9222-lib.mjs';
import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000});
const h=attach(p);
await h.clickTitle('适配视图'); await p.sleep(1000);
await h.focus('sem-source');
console.log('TEXT', (await h.nodeText('sem-source')).replace(/\n+/g,' | ').slice(0,400));
console.log('STATUS', await p.evalv(`document.body.innerText.slice(-250)`));
await p.close(); process.exit(0);
