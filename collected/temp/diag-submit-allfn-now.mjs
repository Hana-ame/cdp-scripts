import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={}; const reqs=[];
p.ws.addEventListener('message', ev=>{
  let m; try{m=JSON.parse(ev.data);}catch{return;}
  if(m.method==='Network.requestWillBeSent' && m.params?.request?.method==='POST' && m.params.request.url.includes('/fn/atlas-canvas/')){
    let j=null; try{j=JSON.parse(m.params.request.postData||'null');}catch{}
    reqs.push({p:new URL(m.params.request.url).pathname,nodeId:j?.nodeId,trigger:j?.trigger,vars:j?.vars?Object.fromEntries(Object.entries(j.vars).filter(([k])=>k!=='contents'&&k!=='peers')):null});
  }
});
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=40`)) break; await sleep(800); }
  await h.focus('联合检验 · submit语义源'); await h.closeInspector(); await sleep(400);
  const inp=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-submit-src"]'); const e=n?.querySelector('input'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(inp.x,inp.y); await sleep(150); reqs.length=0; await p.typeText('hello'); await sleep(900);
  out.afterType=JSON.parse(JSON.stringify(reqs));
  reqs.length=0; await p.key('Enter','Enter',0); await sleep(1800);
  out.afterEnter=JSON.parse(JSON.stringify(reqs));
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally{await p.close();}