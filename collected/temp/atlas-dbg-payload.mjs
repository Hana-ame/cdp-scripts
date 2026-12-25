import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
const caps=[];
const orig=p.ws.onmessage;
p.ws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(m.method==='Network.requestWillBeSent' && String(m.params?.request?.url||'').includes('/fn/atlas-canvas/') && m.params.request.method==='POST'){ let d=null; try{d=JSON.parse(m.params.request.postData||'null');}catch{} if(d){ caps.push({url:m.params.request.url, nodeId:d.nodeId, trigger:d.trigger, vars:d.initialVars ? {valA:d.initialVars.valA,valB:d.initialVars.valB,sum:d.initialVars.sum,statusLine:d.initialVars.statusLine} : d.vars ? {valA:d.vars.valA,valB:d.vars.valB,sum:d.vars.sum} : null}); } } orig(ev); };
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await h.focus('textarea + onChange'); await sleep(400); await h.closeInspector(); await sleep(600);
  caps.length=0;
  const s=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n.querySelector('input[type=range]'); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};})()`);
  console.log('slider before', JSON.stringify(s));
  await p.clickAt(s.x,s.y); await sleep(600);
  console.log('afterClick caps', JSON.stringify(caps.filter(c=>c.nodeId==='eg-reactive-onchange'), null, 2));
  await p.key('End','End'); await sleep(1500);
  console.log('afterEnd caps', JSON.stringify(caps.filter(c=>c.nodeId==='eg-reactive-onchange').slice(-4), null, 2));
  console.log('text now', JSON.stringify(await h.nodeText('eg-reactive-onchange')));
}finally{await p.close();}
