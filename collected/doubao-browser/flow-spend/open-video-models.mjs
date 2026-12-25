import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
// click the video model combobox (Omni 1.2 Flash)
await c.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].filter(x=>x.innerText.includes('Omni')); return b.length ? (b[b.length-1].click(),'clicked '+b.length) : 'not found';})()`);
await sleep(1000);
const out = await c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const opts=[...document.querySelectorAll('mat-option,[role=option],.cdk-overlay-pane *')].filter(vis).map(e=>e.innerText.trim()).filter(Boolean); return JSON.stringify([...new Set(opts)].slice(0,40));})()`);
console.log(out);
c.close();
