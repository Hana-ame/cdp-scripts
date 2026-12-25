import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
await c.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='设置触发器'); b.click(); return 'ok';})()`);
await sleep(1200);
const out = await c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const ov=[...document.querySelectorAll('[role=dialog],[role=menu],[role=listbox],.cdk-overlay-pane,.mat-mdc-menu-panel')].filter(vis); return JSON.stringify(ov.map(e=>e.innerText.replace(/\\n+/g,' | ').slice(0,2000)));})()`);
console.log(out);
c.close();
