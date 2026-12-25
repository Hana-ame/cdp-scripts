import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
await c.evaluate(`(()=>{const b=document.querySelector('.header-user-button'); b.click(); return 'ok';})()`);
await sleep(800);
const out = await c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const ov=[...document.querySelectorAll('.cdk-overlay-pane,[role=dialog]')].filter(vis); const t=ov.map(e=>e.innerText).join(' '); const m=t.match(/[\\d,]+ 个 Google Flow 点数/); const r=t.match(/重置时间：[^\\n]+/); return JSON.stringify({credits:m&&m[0], reset:r&&r[0]});})()`);
console.log(out);
await c.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='关闭账号面板'); if(b) b.click(); return 'closed';})()`);
c.close();
