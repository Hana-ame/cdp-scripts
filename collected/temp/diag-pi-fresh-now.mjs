import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={}; let streams=0;
p.ws.addEventListener('message', ev=>{ let m; try{m=JSON.parse(ev.data);}catch{return;} if(m.method==='Network.responseReceived' && (m.params?.response?.url||'').includes('/pi/admin/events/stream')) streams++; });
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  await h.focus('Pi Agent 运行卡'); await h.closeInspector(); await sleep(1200);
  const before=await p.evalv(`document.querySelector('.react-flow__node[data-id="eg-pi-agent"]')?.innerText`);
  const s0=streams; await sleep(3000); const s1=streams;
  const after=await p.evalv(`document.querySelector('.react-flow__node[data-id="eg-pi-agent"]')?.innerText`);
  out.before=before; out.after3s=after; out.streamsIn3s=s1-s0; out.errors=p.errors;
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,streams,errors:p.errors},null,2)); }
finally{await p.close();}