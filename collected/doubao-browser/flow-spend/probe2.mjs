import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const rd = async () => c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const ov=[...document.querySelectorAll('.cdk-overlay-pane')].filter(vis); const t=ov.map(e=>e.innerText.replace(/\\n+/g,' | ')).join(' ## '); return t.slice(0,1500);})()`);
const clickText = async (txt) => c.evaluate(`(()=>{const all=[...document.querySelectorAll('button, [role=button], span, div')].filter(e=>e.children.length===0 && e.innerText && e.innerText.trim()===${JSON.stringify(txt)}); if(!all.length) return 'no '+${JSON.stringify(txt)}; all[all.length-1].click(); return 'clicked';})()`);
console.log('click x1:', await clickText('x1'));
await sleep(500);
console.log('veo x1:', await rd());
// switch model to Omni
await c.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].filter(x=>x.innerText.includes('Veo 3.1 - Lite')); b[b.length-1].click(); return 'ok';})()`);
await sleep(600);
await c.evaluate(`(()=>{const all=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && e.innerText && e.innerText.trim()==='Omni 1.2 Flash'); all[all.length-1].click(); return 'ok';})()`);
await sleep(800);
console.log('omni x1:', await rd());
const sl = await c.evaluate(`(()=>{const s=[...document.querySelectorAll('input[type=range],mat-slider,[role=slider]')].map(e=>({tag:e.tagName,outer:e.outerHTML.slice(0,300),aria:e.getAttribute('aria-valuetext'),min:e.getAttribute('aria-valuemin'),max:e.getAttribute('aria-valuemax'),now:e.getAttribute('aria-valuenow')})); return JSON.stringify(s);})()`);
console.log('sliders:', sl);
c.close();
