import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-joint2-20261225', { wait: 6500, isolated: true });
const out={};
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;} } })()`); await sleep(150); };
const focusNode=async(query)=>{ for(let a=0;a<4;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(450); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(600); const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); const row=rows.find(b=>b.innerText.includes(${JSON.stringify(query)})); if(!row)return false; row.click(); return true;})()`); if(!clicked) continue; await sleep(2600); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(300); return true;} return false; };
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickIn=async(id,label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const bs=[...n.querySelectorAll('button')].filter(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); const b=bs[0]; if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),text:b.innerText.trim()};})()`); if(!r||r.missing) return r; if(!r.topOk) return {...r,notClickable:true}; await p.clickAt(r.x,r.y); await sleep(300); return r; };
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=5`)) break; await sleep(1000); }
  out.global=await p.evalv(`(()=>{const t=document.body.innerText; return {href:location.href,title:document.title,hasMock:/静态演示模式|未配置后端地址|检测不到后端/.test(t),nodes:document.querySelectorAll('.react-flow__node').length,edges:document.querySelectorAll('.react-flow__edge').length,roomDirTitles:[...document.querySelectorAll('button')].map(b=>b.title||b.getAttribute('aria-label')||'').filter(x=>/房间目录/.test(x)).slice(0,5),assets:[...document.scripts].map(s=>s.src).filter(Boolean).map(s=>s.split('/').pop()).slice(-3)};})()`);
  out.probeFocused=await focusNode('探针：Timer + render varsChanged');
  out.probeInitial=await text('probe-render-timer');
  out.probeButtons0=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="probe-render-timer"]'); return [...n.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean);})()`);
  out.toggleOn=await clickIn('probe-render-timer','开始定时');
  await sleep(900); out.probeAfterOn=await text('probe-render-timer');
  await sleep(2500); out.probeAfterTicks=await text('probe-render-timer');
  const btnOffLabel=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="probe-render-timer"]'); return [...n.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean);})()`);
  out.probeButtonsAfterTicks=btnOffLabel;
  out.toggleOff=await clickIn('probe-render-timer','暂停定时');
  await sleep(900); out.probeAfterOff=await text('probe-render-timer');
  const t1=await text('probe-render-timer'); await sleep(2200); const t2=await text('probe-render-timer'); out.probeAfterOffTickFrozen={t1,t2,same:t1===t2};
  out.errors=p.errors; out.bad=p.bad.slice(0,8);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR', e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally { await p.close(); }
