import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/', { wait: 6500, isolated: true });
const h = attach(p);
const out={};
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;} } })()`); await sleep(200); };
const focusNode=async(query)=>{ for(let a=0;a<4;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(450); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(600); const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); const row=rows.find(b=>b.innerText.includes(${JSON.stringify(query)})); if(!row)return false; row.click(); return true;})()`); if(!clicked) continue; await sleep(2600); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(350); return true;} return false; };
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickBtn=async(id,label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const t=document.elementFromPoint(x,y); return {x,y,topOk:!!t&&(t===b||b.contains(t)),text:b.innerText.trim()};})()`); if(!r||r.missing) return r; if(!r.topOk) return {...r,notClickable:true}; await p.clickAt(r.x,r.y); await sleep(500); return r; };
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(1000); }
  out.initial = await p.evalv(`(()=>{const vp=document.querySelector('.react-flow__viewport'); const sc=vp?parseFloat((vp.style.transform.match(/scale\\(([^)]+)\\)/)||[])[1]||'0'):0; return {href:location.href,title:document.title,nodes:document.querySelectorAll('.react-flow__node').length,edges:document.querySelectorAll('.react-flow__edge').length,scale:+sc.toFixed(3)};})()`);
  out.nodeRender = await p.evalv(`(()=>{const ids=['eg-fetch-card','eg-git-gateway','demo-image-node','demo-video-node','demo-pdf-reader','eg-pi-agent','eg-reactive-onchange','eg-all-in-one','demo-var-morph','demo-pad2d-node','fsm-monitor','fsm-idle','fsm-running','fsm-paused','fsm-done']; const o={}; for(const id of ids){const n=document.querySelector('.react-flow__node[data-id="'+id+'"]'); if(!n){o[id]=null;continue;} const r=n.getBoundingClientRect(); o[id]={w:Math.round(r.width),h:Math.round(r.height),text:n.innerText.slice(0,180),buttons:[...n.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean).slice(0,8),textarea:n.querySelectorAll('textarea').length,media:n.querySelectorAll('img,video,canvas').length};} return o;})()`);
  out.edgeIds = await p.evalv(`(()=>[...document.querySelectorAll('.react-flow__edge')].map(e=>e.getAttribute('data-id')||e.id).filter(Boolean).slice(0,60))()`);
  out.fsmHandles = await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-monitor"]'); return n?{handles:[...n.querySelectorAll('.react-flow__handle')].map(h=>({cls:h.className,id:h.getAttribute('data-handleid')||h.getAttribute('data-handle')||h.getAttribute('aria-label')||''}))}:null;})()`);
  // var-morph fix: reset -> base; enlarge -> 480x270; reset -> base
  await focusNode('vars 驱动形态演示');
  out.varMorphBefore = await text('demo-var-morph');
  out.varMorphReset1 = await clickBtn('demo-var-morph','重置'); await sleep(700); out.varMorphAfterReset1 = await text('demo-var-morph');
  out.varMorphEnlarge = await clickBtn('demo-var-morph','放大宽高'); await sleep(700); out.varMorphAfterEnlarge = await text('demo-var-morph');
  out.varMorphReset2 = await clickBtn('demo-var-morph','重置'); await sleep(700); out.varMorphAfterReset2 = await text('demo-var-morph');
  // fetch card auto-run + real result value
  await focusNode('Fetch 执行卡 · /fn');
  out.fetchBefore = await text('eg-fetch-card');
  const ft=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const e=n.querySelector('textarea'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};})()`);
  out.fetchField=ft;
  if(ft){ const reqBefore=p.requests.length; await p.clickAt(ft.x,ft.y); await p.key('a','KeyA',2); await p.typeText('主房间真值测试'); await sleep(3000); out.fetchAfterType=await text('eg-fetch-card'); out.fetchRequests=p.requests.slice(reqBefore).filter(r=>String(r.url).includes('/fn')).map(r=>({status:r.status,url:String(r.url).replace('http://127.0.0.1:8787','')})); out.fetchStatusLines=(await p.evalv('document.body.innerText')).split('\n').filter(l=>/返回|fn|Payload|错误|error/i.test(l)).slice(-12); }
  // reactive height & visible buttons
  await focusNode('textarea + onChange');
  out.reactive = await text('eg-reactive-onchange');
  out.reactiveButtons = await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect(); return {t:(b.innerText||'').trim(),top:Math.round(r.top),bottom:Math.round(r.bottom),visible:r.width>0&&r.height>0};});})()`);
  // all-in-one tabs and script
  await focusNode('全能控件用法百科');
  out.allInOneBefore = await text('eg-all-in-one');
  out.allInOneTabs = await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); return [...n.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean).slice(0,10);})()`);
  out.errors=p.errors; out.bad=p.bad.slice(0,10);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR', e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally { await p.close(); }
