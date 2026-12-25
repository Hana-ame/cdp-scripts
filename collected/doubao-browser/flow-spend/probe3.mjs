import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const rd = async () => c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const ov=[...document.querySelectorAll('.cdk-overlay-pane')].filter(vis); const t=ov.map(e=>e.innerText.replace(/\\n+/g,' | ')).join(' ## '); return t.slice(-160);})()`);
// click 360p
await c.evaluate(`(()=>{const all=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && e.innerText && e.innerText.trim()==='360p'); all[all.length-1].click(); return all.length;})()`);
await sleep(600);
console.log('omni 360p x1:', await rd());
// slider scan
for (let v = 0; v <= 12; v++) {
  const res = await c.evaluate(`(()=>{const inp=document.querySelector('mat-slider input[type=range]'); if(!inp) return 'no slider'; const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; setter.call(inp, '${v}'); inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true})); return inp.getAttribute('aria-valuetext');})()`);
  await sleep(250);
  const txt = await rd();
  console.log('slider v=' + v, 'aria=' + res, '=>', txt);
}
c.close();
