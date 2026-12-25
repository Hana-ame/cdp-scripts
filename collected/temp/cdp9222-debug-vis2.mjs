import {openPage} from './cdp9222-lib.mjs';
import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000});
console.log('vis',await p.evalv(`({vis:document.visibilityState,hidden:document.hidden,focus:document.hasFocus()})`));
await p.send('Page.bringToFront'); await p.sleep(1500);
console.log('vis2',await p.evalv(`({vis:document.visibilityState,hidden:document.hidden,focus:document.hasFocus()})`));
const h=attach(p); await h.focus('sem-source');
console.log('text',await h.nodeText('sem-source'));
await p.close(); process.exit(0);
