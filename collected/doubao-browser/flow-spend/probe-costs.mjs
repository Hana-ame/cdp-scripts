import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const readOv = async () => c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const ov=[...document.querySelectorAll('[role=dialog],.cdk-overlay-pane,.mat-mdc-menu-panel')].filter(vis); return JSON.stringify(ov.map(e=>e.innerText.replace(/\\n+/g,' | ').slice(0,1200)));})()`);
// click option Nano Banana 3
await c.evaluate(`(()=>{const it=[...document.querySelectorAll('mat-option,[role=option],button')].filter(e=>e.innerText.trim()==='🍌 Nano Banana 3' || e.innerText.trim()==='Nano Banana 3'); if(!it.length) return 'none'; it[it.length-1].click(); return 'clicked '+it.length;})()`);
await sleep(800);
console.log('after NB3:', await readOv());
// open model dropdown again to select 2.1
await c.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].filter(x=>x.innerText.includes('Nano Banana')); b[b.length-1].click(); return 'opened';})()`);
await sleep(800);
await c.evaluate(`(()=>{const it=[...document.querySelectorAll('mat-option,[role=option],button')].filter(e=>e.innerText.includes('Nano Banana 2.1')); it[it.length-1].click(); return 'clicked';})()`);
await sleep(800);
console.log('after NB2.1:', await readOv());
// switch to 视频 tab
await c.evaluate(`(()=>{const t=[...document.querySelectorAll('button,[role=tab]')].filter(e=>e.innerText.trim().includes('视频')); return t.length ? (t[t.length-1].click(), 'video-tab-clicked') : 'no video tab';})()`);
await sleep(800);
console.log('video tab:', await readOv());
c.close();
