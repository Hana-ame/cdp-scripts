import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/', { wait: 6500, isolated: true });
const h = attach(p);
const out={};
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;} } })()`); await sleep(200); };
const focusNode=async(query)=>{ for(let a=0;a<4;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(450); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(600); const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); const row=rows.find(b=>b.innerText.includes(${JSON.stringify(query)})); if(!row)return false; row.click(); return true;})()`); if(!clicked) continue; await sleep(2600); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(350); return true;} return false; };
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickBtn=async(id,label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const t=document.elementFromPoint(x,y); return {x,y,topOk:!!t&&(t===b||b.contains(t)),text:b.innerText.trim()};})()`); if(!r||r.missing) return r; if(!r.topOk) return {...r,notClickable:true}; await p.clickAt(r.x,r.y); await sleep(400); return r; };
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  out.initial = await p.evalv(`(()=>{const vp=document.querySelector('.react-flow__viewport'); const sc=vp?parseFloat((vp.style.transform.match(/scale\\(([^)]+)\\)/)||[])[1]||'0'):0; const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); return {href:location.href,nodes:document.querySelectorAll('.react-flow__node').length,edges:document.querySelectorAll('.react-flow__edge').length,scale:+sc.toFixed(3)};})()`);
  await focusNode('Fetch 执行卡 · /fn');
  out.fetchInitial = await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const e=n.querySelector('textarea'); return {value:e?e.value:null,text:n.innerText};})()`);
  const ft=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const e=n.querySelector('textarea'); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  const req0=p.requests.length; await p.clickAt(ft.x,ft.y); await p.key('a','KeyA',2); await p.typeText('主房间第二轮真值'); await sleep(3000);
  out.fetchAfterType=await text('eg-fetch-card');
  out.fetchRequests=p.requests.slice(req0).filter(r=>String(r.url).includes('/fn')).map(r=>({status:r.status,url:String(r.url).replace('http://127.0.0.1:8787','')}));
  out.fetchStatus=(await p.evalv('document.body.innerText')).split('\n').filter(l=>l.startsWith('返回：')).slice(-1);
  await focusNode('textarea + onChange');
  out.reactiveBefore=await text('eg-reactive-onchange');
  const sliders=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>{const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};});})()`);
  await p.clickAt(sliders[0].x,sliders[0].y); await p.key('End','End'); await sleep(1300);
  out.reactiveAfterAEnd=await text('eg-reactive-onchange');
  const sliders2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>{const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};});})()`);
  await p.clickAt(sliders2[1].x,sliders2[1].y); await p.key('Home','Home'); await sleep(1500);
  out.reactiveAfterBHome=await text('eg-reactive-onchange');
  await focusNode('状态 A：IDLE 待机');
  out.fsmEdges = await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__edge')].map(e=>e.getAttribute('data-id')||e.id).filter(id=>/fsm-(idle|running|paused|done)-monitor/.test(id)))`);
  out.fsmMonitorBefore=await text('fsm-monitor');
  out.fsmIdle=await text('fsm-idle');
  out.fsmStartClick=await clickBtn('fsm-idle','▶ 启动'); await sleep(1200);
  out.fsmMonitorAfterStart=await text('fsm-monitor');
  out.fsmRunningAfterStart=await text('fsm-running');
  out.errors=p.errors; out.bad=p.bad.slice(0,10);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR', e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally { await p.close(); }
