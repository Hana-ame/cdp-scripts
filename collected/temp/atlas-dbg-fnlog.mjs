import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await p.evalv(`(()=>{window.__fnLog=[]; const of=window.fetch.bind(window); window.fetch=async(...args)=>{const res=await of(...args); const url=String(args[0]?.url||args[0]||''); if(url.includes('/fn/atlas-canvas/') && String(args[1]?.method||'GET')==='POST'){ try{const clone=res.clone(); const j=await clone.json(); let req=null; try{req=JSON.parse(args[1].body);}catch{} window.__fnLog.push({url, nodeId:req?.nodeId, trigger:req?.trigger?.kind, changed:req?.trigger?.changedKeys, prevValA:req?.trigger?.prevVars?.valA, curValA:req?.initialVars?.valA, prevSum:req?.trigger?.prevVars?.sum, curSum:req?.initialVars?.sum, resOk:j.ok, resValA:j.updatedVars?.valA, resSum:j.updatedVars?.sum, resStatus:j.updatedVars?.statusLine, hasCode:!!req?.code});}catch(e){ window.__fnLog.push({url,err:String(e)}); } } return res;};})()`);
  await h.focus('textarea + onChange'); await sleep(400); await h.closeInspector(); await sleep(800);
  await p.evalv(`window.__fnLog.length=0`);
  const s=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n.querySelector('input[type=range]'); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};})()`);
  await p.clickAt(s.x,s.y); await sleep(900);
  await p.key('End','End'); await sleep(2000);
  const logs=await p.evalv(`window.__fnLog.filter(x=>x.nodeId==='eg-reactive-onchange')`);
  console.log('logs', JSON.stringify(logs.slice(-12),null,2));
  console.log('text', JSON.stringify(await h.nodeText('eg-reactive-onchange')));
  console.log('errors', JSON.stringify(p.errors));
}finally{await p.close();}
