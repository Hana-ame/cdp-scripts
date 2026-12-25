import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:8787/atlas-e2e-fix-20261225';
const p1=await openPage(url,{wait:6500,isolated:true});
const p2=await openPage(url,{wait:6500,isolated:true});
const h1=attach(p1), h2=attach(p2); const out={};
try{
  for(const p of [p1,p2]) for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  await h1.focus('② 上游数据源：数值发生器'); await h1.closeInspector(); await sleep(400);
  await h2.focus('② 上游数据源：数值发生器'); await h2.closeInspector(); await sleep(400);
  const read=(p)=>p.evalv(`document.querySelector('.react-flow__node[data-id="demo-flow-source"]')?.innerText`);
  out.before={p1:await read(p1),p2:await read(p2)};
  const plus=await p1.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-source"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='+10'); const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p1.clickAt(plus.x,plus.y); await sleep(1600);
  out.after={p1:await read(p1),p2:await read(p2)};
  out.errors={p1:p1.errors,p2:p2.errors}; out.bad={p1:p1.bad.slice(0,3),p2:p2.bad.slice(0,3)};
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:{p1:p1.errors,p2:p2.errors}},null,2)); }
finally{ await p1.close(); await p2.close(); }