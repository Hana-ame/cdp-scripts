import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={};
const reqs=[];
p.ws.addEventListener('message', ev=>{ let m; try{m=JSON.parse(ev.data);}catch{return;} if(m.method==='Network.requestWillBeSent' && m.params?.request?.url?.includes('/fn/atlas-canvas/smoke')) reqs.push(m.params.request.postData||''); });
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=40`)) break; await sleep(800); }
  await h.focus('联合检验 · submit语义源'); await h.closeInspector(); await sleep(400);
  out.nodeTextBefore=await p.evalv(`document.querySelector('.react-flow__node[data-id="joint-submit-src"]')?.innerText`);
  const inp=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-submit-src"]'); const e=n?.querySelector('input'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,ph:e.placeholder};})()`);
  out.inp=inp;
  await p.clickAt(inp.x,inp.y); await sleep(150); await p.typeText('hello'); await sleep(600);
  reqs.length=0; await p.key('Enter','Enter',0); await sleep(1800);
  out.bodies=reqs.map(s=>{try{return JSON.parse(s);}catch{return s.slice(0,300);}});
  out.nodeTextAfter=await p.evalv(`document.querySelector('.react-flow__node[data-id="joint-submit-src"]')?.innerText`);
  out.dstText=await p.evalv(`document.querySelector('.react-flow__node[data-id="joint-submit-dst"]')?.innerText`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally{await p.close();}