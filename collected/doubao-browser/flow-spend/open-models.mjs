import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
await c.evaluate(`(()=>{const els=[...document.querySelectorAll('button,[role=combobox]')].filter(e=>e.innerText.includes('Nano Banana 2 Lite')); const el=els[els.length-1]; el.click(); return el.outerHTML.slice(0,200);})()`);
await sleep(1200);
const out = await c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const ov=[...document.querySelectorAll('[role=dialog],[role=menu],[role=listbox],.cdk-overlay-pane,.mat-mdc-menu-panel')].filter(vis); return JSON.stringify(ov.map(e=>e.innerText.replace(/\\n+/g,' | ').slice(0,3000)));})()`);
console.log(out);
c.close();
