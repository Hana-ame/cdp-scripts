import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 8000, isolated: true });
const h = attach(p);
const text=async(id)=>p.evalv(`document.querySelector('.react-flow__node[data-id="${id}"]')?.innerText`);
try {
  await h.focus('拖动条'); await sleep(500); await h.closeInspector(); await sleep(400);
  console.log('before', JSON.stringify(await text('demo-slider-node')));
  const sr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]'); const e=n?.querySelector('input[type=range]'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(sr.x,sr.y); await p.key('Home','Home'); await sleep(2500);
  console.log('after', JSON.stringify(await text('demo-slider-node')));
  const beforeReqs=p.requests.length;
  // focus monitor leaving inspector open
  const ok=await h.focus('交互控件下游实时监视器'); await sleep(700);
  console.log('monitor', JSON.stringify(await text('demo-controls-monitor')));
  console.log('inspectorText', JSON.stringify((await p.evalv(`(()=>{const b=document.querySelector('button[title="关闭编辑面板"]'); let root=b?b.closest('div.fixed,aside,div[class*="w-"]'):null; return (document.body.innerText||'').slice(0,0);})()`))));
  console.log('bodyHasMonitorLog', await p.evalv(`(()=>{const t=document.body.innerText; const i=t.indexOf('运行日志'); return i>=0?t.slice(Math.max(0,i-200), i+600):t.slice(-800);})()`));
  console.log('newReqs', JSON.stringify(p.requests.slice(beforeReqs).filter(r=>r.url.includes('/fn/')).slice(-10)));
  console.log('errors', JSON.stringify(p.errors)); console.log('bad', JSON.stringify(p.bad.slice(0,5)));
} finally { await p.close(); }
