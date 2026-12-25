import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const rd = async () => c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const ov=[...document.querySelectorAll('.cdk-overlay-pane')].filter(vis); const t=ov.map(e=>e.innerText.replace(/\\n+/g,' | ')).join(' ## '); const m=t.match(/时长 \\| (\\d+) 秒[\\s\\S]*?生成将消耗 (\\d+) 个点数/); return m ? {dur:m[1], cost:m[2]} : t.slice(-80);})()`);
await c.evaluate(`(()=>{const all=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && e.innerText && e.innerText.trim()==='720p'); all[all.length-1].click(); return all.length;})()`);
await sleep(600);
console.log('720p after switch:', JSON.stringify(await rd()));
for (let v of [0,1,2,3,4,5,6,7,8,9,10,11,12]) {
  await c.evaluate(`(()=>{const inp=document.querySelector('mat-slider input[type=range]'); const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; setter.call(inp, '${v}'); inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true})); return 1;})()`);
  await sleep(250);
  console.log('v=' + v, JSON.stringify(await rd()));
}
c.close();
