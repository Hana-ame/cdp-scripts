import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 8000, isolated: true });
const h = attach(p);
const text=async(id)=>p.evalv(`document.querySelector('.react-flow__node[data-id="${id}"]')?.innerText`);
try {
  await h.focus('拖动条'); await sleep(500); await h.closeInspector(); await sleep(400);
  const sr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]'); const e=n?.querySelector('input[type=range]'); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  const reqStart=p.requests.length;
  await p.clickAt(sr.x,sr.y); await p.key('ArrowRight','ArrowRight'); await sleep(2500);
  console.log('slider', JSON.stringify(await text('demo-slider-node')));
  console.log('reqs', JSON.stringify(p.requests.slice(reqStart).map(r=>({s:r.status,u:r.url.replace('http://127.0.0.1:8787','')})),null,2));
  await h.focus('交互控件下游实时监视器'); await sleep(600);
  console.log('monitor', JSON.stringify(await text('demo-controls-monitor')));
  // click advanced tab
  const tab=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim().startsWith('高级')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,text:b.innerText};})()`);
  console.log('tab', tab); if(tab){await p.clickAt(tab.x,tab.y); await sleep(700);}
  console.log('advText', JSON.stringify((await p.evalv(`document.body.innerText`)).match(/运行日志[\s\S]{0,600}/g)?.slice(0,2)||[]));
  console.log('refreshBtn', await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='刷新控件脚本'); return b?{title:b.title,r:b.getBoundingClientRect().toJSON()}:null;})()`));
  console.log('errors', JSON.stringify(p.errors)); console.log('bad', JSON.stringify(p.bad.slice(0,5)));
} finally { await p.close(); }
