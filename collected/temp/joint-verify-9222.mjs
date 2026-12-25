import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p);
const out={};
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;} } })()`); await sleep(180); };
const focusNode=async(query)=>{ for(let a=0;a<4;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(450); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(650); const ok=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); const row=rows.find(b=>b.innerText.includes(${JSON.stringify(query)})) || rows[0]; if(!row)return false; row.click(); return true;})()`); if(!ok) continue; await sleep(2500); await h.closeInspector(); await sleep(300); return true;} return false; };
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const findBtn=async(id,label)=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const t=document.elementFromPoint(x,y); return {x,y,topOk:!!t&&(t===b||b.contains(t)),text:b.innerText.trim()};})()`);
const clickBtn=async(id,label)=>{ let r=await findBtn(id,label); if(!r||r.missing) return r; if(!r.topOk){ await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(b)b.scrollIntoView({block:'center'});})()`); await sleep(700); r=await findBtn(id,label); } if(!r||r.missing||!r.topOk) return {...r,notClickable:true}; await p.clickAt(r.x,r.y); await sleep(900); return r; };
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(1000); }
  out.page=await p.evalv(`(()=>({href:location.href,nodes:document.querySelectorAll('.react-flow__node').length,edges:document.querySelectorAll('.react-flow__edge').length,asset:[...document.scripts].map(s=>s.src).find(s=>s.includes('/assets/index-'))?.split('/').pop()||null}))()`);
  // 1) reactive onchange
  out.reactiveFocused=await focusNode('textarea + onChange');
  out.reactiveInitial=await text('eg-reactive-onchange');
  const sliders=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>{const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value,min:e.min,max:e.max,w:r.width,h:r.height};});})()`);
  out.reactiveSliders=sliders;
  if(sliders.length>=2){
    await p.clickAt(sliders[0].x,sliders[0].y); await p.key('End','End'); await sleep(1300);
    out.reactiveAfterAEnd={vals:await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>e.value);})()`),text:await text('eg-reactive-onchange')};
    await p.clickAt(sliders[1].x,sliders[1].y); await p.key('Home','Home'); await sleep(1300);
    out.reactiveAfterBHome={vals:await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>e.value);})()`),text:await text('eg-reactive-onchange')};
  }
  // 2) var-morph
  out.varMorphFocused=await focusNode('vars 驱动形态演示');
  const vm=async()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const r=n.getBoundingClientRect(); return {text:n.innerText,rect:{x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)}};})()`);
  out.varMorphInitial=await vm();
  out.varMorphReset1Click=await clickBtn('demo-var-morph','重置'); await sleep(900); out.varMorphAfterReset1=await vm();
  out.varMorphEnlargeClick=await clickBtn('demo-var-morph','放大宽高'); await sleep(900); out.varMorphAfterEnlarge=await vm();
  out.varMorphReset2Click=await clickBtn('demo-var-morph','重置'); await sleep(900); out.varMorphAfterReset2=await vm();
  // 3) all-in-one slider onChange true value
  out.allInOneFocused=await focusNode('全能控件用法百科');
  await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); s.scrollIntoView({block:'center'});})()`); await sleep(600);
  const slr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); const r=s.getBoundingClientRect(); return {x:r.x+r.width*0.85,y:r.y+r.height/2};})()`);
  await p.clickAt(slr.x,slr.y); await sleep(900);
  out.allInOneSlider=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); return {val:s.value,text:n.innerText.slice(-220)};})()`);
  // 4) Fetch card auto-run + real return status
  out.fetchFocused=await focusNode('Fetch 执行卡 · /fn');
  const reqBefore=p.requests.length;
  const ft=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const e=n.querySelector('textarea'); if(!e)return null; e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};})()`);
  if(ft){ await p.clickAt(ft.x,ft.y); await p.key('a','KeyA',2); await p.typeText('联合检验真值'); await sleep(2800); }
  out.fetchAfterType={cap:await p.evalv(`(()=>{return [...new Set(window.__cap||[])]})()`),nodeText:await text('eg-fetch-card'),fnRequests:p.requests.slice(reqBefore).filter(r=>String(r.url).includes('/fn')).map(r=>({status:r.status,url:String(r.url).replace('http://127.0.0.1:8787','')})),statusLines:(await p.evalv('document.body.innerText')).split('\n').filter(l=>/返回：|Payload|变更：|错误/.test(l)).slice(-8)};
  out.errors=p.errors; out.bad=p.bad.slice(0,12);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad.slice(0,12); console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }

