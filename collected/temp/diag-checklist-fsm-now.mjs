import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const out={};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  // checklist DOM detail
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
  await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'任务清单'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(650);
  await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>((b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim().includes('任务清单'))); if(hit)hit.click();})()`); await sleep(2600);
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(400);
  out.checklist=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); const els=[...n.querySelectorAll('[role=checkbox]')]; return {nodeRect:n.getBoundingClientRect().toJSON(), checked:els.map(e=>({label:(e.innerText||'').trim(),aria:e.getAttribute('aria-checked'),rect:e.getBoundingClientRect().toJSON(),tag:e.tagName,cls:e.className,top:(()=>{const r=e.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return t?t.tagName+'.'+String(t.className).slice(0,80)+'|'+(t.innerText||'').slice(0,30):null;})()}))};})()`);
  // click 2nd checkbox center manually
  const el=out.checklist.checked[1];
  await p.clickAt(el.rect.x+el.rect.width/2, el.rect.y+el.rect.height/2); await sleep(1000);
  out.checklistAfter=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); return {checked:[...n.querySelectorAll('[role=checkbox]')].map(e=>e.getAttribute('aria-checked')),text:n.innerText};})()`);
  out.aggAfter=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-aggregator"]');return n?n.innerText:null;})()`);

  // FSM inspect
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
  await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'状态 A：IDLE'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(650);
  await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>((b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim()==='状态 A：IDLE 待机')); if(hit)hit.click();})()`); await sleep(2600);
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(400);
  out.fsm=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-idle"]'); const bs=[...n.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {txt:(b.innerText||'').trim().slice(0,40),rect:r.toJSON(),top:t?t.tagName+'.'+String(t.className).slice(0,80)+'|'+(t.innerText||'').slice(0,20):null};}); return {nodeRect:n.getBoundingClientRect().toJSON(),vp:window.innerHeight, buttons:bs};})()`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally{ await p.close(); }