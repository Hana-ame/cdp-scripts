import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p);
async function focusNode(q){
  for(let a=0;a<3;a++){
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
    const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(q)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(650);
    const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>((b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim()===${JSON.stringify(q)})); if(!hit)return false; hit.click(); return true;})()`); if(!clicked) continue; await sleep(2600); return true;
  }
  throw new Error('focus failed');
}
const allReqs=[];
p.ws.addEventListener('message', ev=>{
  let m; try{ m=JSON.parse(ev.data); }catch{ return; }
  if(m.method==='Network.requestWillBeSent' && m.params?.request?.method==='POST' && m.params.request.url.includes('/fn/atlas-canvas/')){
    const u=new URL(m.params.request.url);
    allReqs.push({p:u.pathname,postData:m.params.request.postData||'',ts:Date.now()});
  }
});
const read=async()=>{
  const t=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]');return n?n.innerText:null;})()`);
  const m=/ops=(\d+)\s+tick=(\d+)\s+enabled=(true|false)\s+interval=(\d+)/.exec(t||'');
  return {ops:m?+m[1]:null,tick:m?+m[2]:null,enabled:m?m[3]:null,interval:m?+m[4]:null};
};
async function clickLabel(label){
  const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]'); const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); const r=b.getBoundingClientRect(); return r.width>0&&r.height>0&&(t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)}));}); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(!r) throw new Error('missing '+label);
  await p.clickAt(r.x,r.y);
}
const out={steps:{}};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await focusNode('联合检验 · 定时器边界探针'); await h.closeInspector(); await sleep(500);
  const actions=[['toggleOn','开始定时'],['toggleOff','暂停定时'],['interval15','15s'],['tick','触发一次']];
  for(const [key,label] of actions){ allReqs.length=0; await clickLabel(label); await sleep(1700); const st=await read(); out.steps[key]={state:st, reqs:allReqs.map(r=>({p:r.p,postLen:r.postData.length})), uCount:allReqs.filter(r=>r.p.includes('/fn/atlas-canvas/u_')).length, smokeCount:allReqs.filter(r=>r.p.endsWith('/smoke')).length}; }
  out.errors=p.errors; out.bad=p.bad.slice(0,6);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }
