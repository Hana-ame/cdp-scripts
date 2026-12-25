import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
const h=attach(p);
async function focusNode(q,{exact=true}={}){
  for(let a=0;a<3;a++){
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
    const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(q)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(650);
    const needle=JSON.stringify(q); const cmp=exact?`t===${needle}`:`t.includes(${needle})`;
    const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>{const t=(b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim(); return ${cmp};}); if(!hit)return false; hit.click(); return true;})()`); if(!clicked) continue; await sleep(2600); return true;
  }
  throw new Error('focusNode failed '+q);
}
const read=async()=>{
  const t=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]');return n?n.innerText:null;})()`);
  const m=/ops=(\d+)\s+tick=(\d+)\s+enabled=(true|false)\s+interval=(\d+)/.exec(t||'');
  return {text:t,ops:m?+m[1]:null,tick:m?+m[2]:null,enabled:m?m[3]:null,interval:m?+m[4]:null};
};
const fnReqs=[];
p.ws.addEventListener('message', ev=>{
  let m; try{ m=JSON.parse(ev.data); }catch{ return; }
  if(m.method==='Network.requestWillBeSent' && m.params?.request?.url?.includes('/fn/atlas-canvas/smoke') && m.params.request.method==='POST'){
    fnReqs.push({ts:Date.now(),url:m.params.request.url,postData:m.params.request.postData||null,id:m.params.requestId});
  }
});
const clickLabel=async(label)=>{
  let pos=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]'); if(!n)return null; const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); const r=b.getBoundingClientRect(); return r.width>0&&r.height>0&&(${JSON.stringify(label)}===''||t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)}));}); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),text:b.innerText.trim()};})()`);
  if(!pos||pos.missing) throw new Error('button missing '+label+' '+JSON.stringify(pos));
  if(!pos.topOk){ await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]'); const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(b)b.scrollIntoView({block:'center'});})()`); await sleep(700); pos=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]'); const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(!b)return null; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),text:b.innerText.trim()};})()`); }
  await p.clickAt(pos.x,pos.y); return pos;
};
const out={};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await focusNode('联合检验 · 定时器边界探针'); await h.closeInspector(); await sleep(500);
  out.initial=await read();
  // toggle on
  fnReqs.length=0; out.toggleOnClick=await clickLabel('开始定时'); await sleep(1200);
  out.afterToggleOn={state:await read(),fnCount:fnReqs.length,fnReqs:fnReqs.map(r=>r.postData?.slice(0,200))};
  // toggle off
  fnReqs.length=0; out.toggleOffClick=await clickLabel('暂停定时'); await sleep(1200);
  out.afterToggleOff={state:await read(),fnCount:fnReqs.length};
  // interval 15s
  fnReqs.length=0; out.intervalClick=await clickLabel('15s'); await sleep(1200);
  out.afterInterval={state:await read(),fnCount:fnReqs.length};
  // fire once
  fnReqs.length=0; out.tickClick=await clickLabel('触发一次'); await sleep(1600);
  const bodies=fnReqs.map(r=>{ try{ const j=JSON.parse(r.postData||'{}'); return {nodeId:j.nodeId, varsTick:j.vars?.tick, varsInterval:j.vars?.intervalSec, selfTick:j.selfEntity?.vars?.tick, selfInterval:j.selfEntity?.vars?.intervalSec, keys:Object.keys(j)}; }catch{ return {raw:(r.postData||'').slice(0,300)}; } });
  out.afterTick={state:await read(),fnCount:fnReqs.length,bodies};
  out.errors=p.errors; out.bad=p.bad.slice(0,8);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad.slice(0,8); console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }
