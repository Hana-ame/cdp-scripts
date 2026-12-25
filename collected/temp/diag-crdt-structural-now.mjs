import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:8787/atlas-e2e-fix-20261225';
const p1=await openPage(url,{wait:6500,isolated:true}); const p2=await openPage(url,{wait:6500,isolated:true});
const h1=attach(p1), h2=attach(p2); const out={};
try{
  for(const p of [p1,p2]) for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  await h1.focus('⑥ 图片节点示例'); await h1.closeInspector(); await sleep(300);
  await h2.focus('⑥ 图片节点示例'); await h2.closeInspector(); await sleep(300);
  const tf=(p)=>p.evalv(`document.querySelector('.react-flow__node[data-id="demo-image-node"]')?.style.transform`);
  const rect=await p1.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=n.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+14};})()`);
  out.before={p1:await tf(p1),p2:await tf(p2)};
  await p1.drag(rect.x,rect.y,rect.x+60,rect.y+30,12); await sleep(1800);
  out.after={p1:await tf(p1),p2:await tf(p2)};
  out.errors={p1:p1.errors,p2:p2.errors}; out.bad={p1:p1.bad.slice(0,3),p2:p2.bad.slice(0,3)};
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:{p1:p1.errors,p2:p2.errors}},null,2)); }
finally{ await p1.close(); await p2.close(); }