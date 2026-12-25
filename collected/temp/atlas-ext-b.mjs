import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h = attach(p);
const out={};
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;}} })()`); await sleep(200); };
const focusNode=async(query)=>{ for(let a=0;a<4;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(450); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(600); const ok=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const row=[...root.querySelectorAll('button')].find(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); if(!row)return false; row.click(); return true;})()`); if(!ok) continue; await sleep(2600); await h.closeInspector(); await sleep(350); return true;} return false; };
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickBtn=async(id,label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(!b)return {missing:true}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const t=document.elementFromPoint(x,y); return {x,y,topOk:!!t&&(t===b||b.contains(t)),text:b.innerText.trim()};})()`); if(!r||r.missing) return r; if(!r.topOk) return {...r,notClickable:true}; await p.clickAt(r.x,r.y); await sleep(500); return r; };
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  // B1 reactive onchange
  await focusNode('textarea + onChange');
  out.reactiveInitial=await text('eg-reactive-onchange');
  const sliders=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>{const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value,min:e.min,max:e.max};});})()`);
  out.reactiveSliders=sliders;
  await p.clickAt(sliders[0].x,sliders[0].y); await p.key('End','End'); await sleep(1300);
  out.reactiveAfterAEnd=await text('eg-reactive-onchange');
  const sliders2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>{const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};});})()`);
  await p.clickAt(sliders2[1].x,sliders2[1].y); await p.key('Home','Home'); await sleep(1300);
  out.reactiveAfterBHome=await text('eg-reactive-onchange');
  // multiline textarea typing
  const ta=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n.querySelector('textarea'); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(ta.x,ta.y); await p.key('a','KeyA',2); await p.typeText('第一行'); await p.key('Enter','Enter'); await p.typeText('第二行'); await sleep(900);
  out.reactiveTextareaAfter=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n.querySelector('textarea'); return e?{exists:true,value:e.value,rect:e.getBoundingClientRect().toJSON()}:{exists:false};})()`);
  out.reactiveAfterType=await text('eg-reactive-onchange');
  out.reactiveBroadcastClick=await clickBtn('eg-reactive-onchange','broadcast 广播'); await sleep(1400);
  out.reactiveAfterBroadcast=await text('eg-reactive-onchange');
  out.reactiveStatusAfterBroadcast=(await p.evalv('document.body.innerText')).split('\n').filter(l=>/broadcast|广播/.test(l)).slice(-5);
  out.reactiveToggleWire=await clickBtn('eg-reactive-onchange','切为拒接连线'); await sleep(1000);
  out.reactiveAfterToggle=await text('eg-reactive-onchange');
  await clickBtn('eg-reactive-onchange','恢复允许连线'); await sleep(800);
  // B2 Fetch /fn card
  await focusNode('Fetch 执行卡 · /fn');
  out.fetchInitial=await text('eg-fetch-card');
  const ft=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const e=n.querySelector('textarea'); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};})()`);
  const reqBefore=p.requests.length;
  await p.clickAt(ft.x,ft.y); await p.key('a','KeyA',2); await p.typeText('测试参数-autorun'); await sleep(2800);
  out.fetchAfterType=await text('eg-fetch-card');
  out.fetchRequestsAfterType=p.requests.slice(reqBefore).filter(r=>String(r.url).includes('/fn'));
  out.fetchStatusLinesAfterType=(await p.evalv('document.body.innerText')).split('\n').filter(l=>/fn|结果|执行|输入|error|Error|输出/.test(l)).slice(-12);
  out.fetchBtnClick=await clickBtn('eg-fetch-card','执行 /fn'); await sleep(2200);
  out.fetchAfterManual=await text('eg-fetch-card');
  out.fetchRequestsAll=p.requests.filter(r=>String(r.url).includes('/fn'));
  out.fetchStatusLinesAll=(await p.evalv('document.body.innerText')).split('\n').filter(l=>/fn|结果|执行|输出|error|Error/.test(l)).slice(-15);
  out.fetchTextareaStill=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const e=n.querySelector('textarea'); return e?{exists:true,value:e.value}:{exists:false};})()`);
  out.errors=p.errors; out.bad=p.bad.slice(0,10);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR', e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally { await p.close(); }
