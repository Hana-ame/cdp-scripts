import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h = attach(p);
const out={};
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;}} })()`); await sleep(200); };
const focusNode=async(query)=>{
  for(let a=0;a<4;a++){
    await closeAnyModal();
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`);
    await sleep(450);
    const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`);
    if(!set) continue;
    await sleep(600);
    const ok=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const row=[...root.querySelectorAll('button')].find(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); if(!row)return false; row.click(); return true;})()`);
    if(!ok) continue;
    await sleep(2600);
    await h.closeInspector(); await sleep(350);
    return true;
  }
  return false;
};
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickBtn=async(id, label)=>{
  for(let a=0;a<3;a++){
    const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)} || t.includes(${JSON.stringify(label)});}); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const t=document.elementFromPoint(x,y); return {x,y,topOk:!!t&&(t===b||b.contains(t)),rect:r.toJSON(),text:b.innerText.trim().slice(0,50)};})()`);
    if(!r||r.missing) return r;
    if(r.topOk && r.y>40 && r.y<860){ await p.clickAt(r.x,r.y); await sleep(500); return r; }
    await sleep(500);
  }
  return {notClickable:true};
};
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  // A1 semantic chain
  await focusNode('语义信号源'); out.semSourceInitial=await text('sem-source');
  out.semFanoutInitial=await text('sem-fanout');
  out.semFaninInitial=await text('sem-fanin');
  out.semIncClick=await clickBtn('sem-source','出口1 +1');
  await sleep(1600);
  out.semSourceAfterInc=await text('sem-source');
  out.semFanoutAfterInc=await text('sem-fanout');
  out.semFaninAfterInc=await text('sem-fanin');
  await focusNode('N→1 汇聚器'); out.semAvgClick=await clickBtn('sem-fanin','均值'); await sleep(1000); out.semFaninAfterAvg=await text('sem-fanin');
  out.semListClick=await clickBtn('sem-fanin','拼接'); await sleep(1000); out.semFaninAfterList=await text('sem-fanin');
  out.semSumClick=await clickBtn('sem-fanin','求和'); await sleep(1000); out.semFaninAfterSum=await text('sem-fanin');
  // A2 data flow
  await focusNode('任务清单');
  out.checklistBefore=await text('demo-flow-checklist');
  out.checklistChecks=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); return [...n.querySelectorAll('input[type=checkbox]')].map((e,i)=>{const r=e.getBoundingClientRect(); return {i,checked:e.checked,x:r.x+r.width/2,y:r.y+r.height/2,parent:(e.closest('label')||e.parentElement)?.innerText?.slice(0,60)||''};});})()`);
  const c2=out.checklistChecks.find(c=>c.parent.includes('勾选任意待办'));
  if(c2){ await p.clickAt(c2.x,c2.y); await sleep(1800); }
  out.checklistAfter=await text('demo-flow-checklist');
  out.aggregatorAfterCheck=await text('demo-flow-aggregator');
  await focusNode('数值发生器');
  out.sourceBefore=await text('demo-flow-source');
  out.sourcePlusClick=await clickBtn('demo-flow-source','+10'); await sleep(1500);
  out.sourceAfterPlus=await text('demo-flow-source');
  out.aggregatorAfterPlus=await text('demo-flow-aggregator');
  out.sourcePushClick=await clickBtn('demo-flow-source','沿连线推送事件'); await sleep(1800);
  out.sourceAfterPush=await text('demo-flow-source');
  out.aggregatorAfterPush=await text('demo-flow-aggregator');
  await focusNode('下游消费者');
  out.aggResetClick=await clickBtn('demo-flow-aggregator','清零推送加成'); await sleep(1200);
  out.aggregatorAfterReset=await text('demo-flow-aggregator');
  out.errors=p.errors; out.bad=p.bad.slice(0,10);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR', e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally { await p.close(); }
