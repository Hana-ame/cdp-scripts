import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-joint3-20261225', { wait: 6500, isolated: true });
const reqs=[];
p.ws.addEventListener('message', (ev)=>{ try{ const m=JSON.parse(ev.data); if(m.method==='Network.requestWillBeSent' && (m.params.request?.url||'').includes('/fn/atlas-canvas/smoke')){ let b=null; try{b=JSON.parse(m.params.request.postData||'null');}catch{} reqs.push({t:Date.now(),nodeId:b?.nodeId,payload:b?.vars?.payload,selfPayload:b?.selfEntity?.vars?.payload,input:b?.vars?.input}); } }catch{} });
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;} } })()`); await sleep(150); };
const focusNode=async(query)=>{ for(let a=0;a<4;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(450); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(600); const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); const row=rows.find(b=>b.innerText.includes(${JSON.stringify(query)})); if(!row)return false; row.click(); return true;})()`); if(!clicked) continue; await sleep(2600); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(300); return true;} return false; };
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const out={};
try {
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=5`)) break; await sleep(1000); }
  out.focused=await focusNode('探针：submit 脚本更新语义出口');
  out.before=await text('probe-submit-script');
  const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="probe-submit-script"]'); const e=n?.querySelector('input[type="text"]'); if(!e)return null; const rr=e.getBoundingClientRect(); return {x:rr.x+rr.width/2,y:rr.y+rr.height/2};})()`);
  if(r){ await p.clickAt(r.x,r.y); await p.typeText('hello'); await p.key('Enter'); await sleep(1000); }
  out.afterSubmit=await text('probe-submit-script');
  out.reqs=reqs;
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR',e.stack||e); }
finally { await p.close(); }