import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
async function focusNode(q, {exact=false}={}){
  for(let a=0;a<3;a++){
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`);
    await sleep(500);
    const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(q)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`);
    if(!set) continue;
    await sleep(650);
    const needle=JSON.stringify(q);
    const cmp=exact?`t===${needle}`:`t.includes(${needle})`;
    const expr=`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>{const t=(b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim(); return ${cmp}; }); if(!hit)return false; hit.click(); return true;})()`; 
    const clicked=await p.evalv(expr);
    if(!clicked) continue;
    await sleep(2600);
    return true;
  }
  throw new Error('focusNode failed '+q);
}
const out={};
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }

  // 1) 2D Pad
  await focusNode('⑨ 2D Pad 拖动板示例',{exact:true}); await h.closeInspector(); await sleep(500);
  const padInfo=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); const pad=[...n.querySelectorAll('div')].find(d=>typeof d.className==='string'&&d.className.includes('cursor-crosshair')&&d.className.includes('rounded-xl')); const r=pad.getBoundingClientRect(); const inputs=[...n.querySelectorAll('input')].map(i=>i.value); return {rect:r.toJSON(),inputs,text:n.innerText,monitor:document.querySelector('.react-flow__node[data-id="demo-controls-monitor"]')?.innerText};})()`);
  const padR=padInfo.rect; const sx=padR.x+padR.width*0.625, sy=padR.y+padR.height*0.575; const tx=padR.x+padR.width*0.2, ty=padR.y+padR.height*0.2;
  await p.drag(sx,sy,tx,ty,18); await sleep(600);
  const padAfterDrag=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); return {inputs:[...n.querySelectorAll('input')].map(i=>i.value),text:n.innerText,monitor:document.querySelector('.react-flow__node[data-id="demo-controls-monitor"]')?.innerText};})()`);
  const kx=padR.x+padR.width*0.5, ky=padR.y+padR.height*0.9; await p.clickAt(kx,ky); await sleep(300); await p.key('ArrowRight','ArrowRight'); await p.key('ArrowRight','ArrowRight'); await sleep(500);
  const padAfterKey=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); return {inputs:[...n.querySelectorAll('input')].map(i=>i.value),text:n.innerText};})()`);
  const cx=padR.x+padR.width/2, cy=padR.y+padR.height/2;
  await p.mouse('mouseMoved',cx,cy,{button:'none'}); await p.mouse('mousePressed',cx,cy); await p.mouse('mouseReleased',cx,cy); await sleep(80); await p.mouse('mousePressed',cx,cy,{clickCount:2}); await p.mouse('mouseReleased',cx,cy,{clickCount:2}); await sleep(600);
  const padAfterDbl=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); return {inputs:[...n.querySelectorAll('input')].map(i=>i.value),text:n.innerText};})()`);
  out.pad={before:padInfo, afterDrag:padAfterDrag, afterKey:padAfterKey, afterDblclick:padAfterDbl};

  // 2) image button
  await focusNode('⑩ 四态图片按钮示例',{exact:true}); await h.closeInspector(); await sleep(500);
  const ibBefore=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-button-node"]'); const img=[...n.querySelectorAll('img')].find(i=>i.className.includes('object-contain')); const r=img.getBoundingClientRect(); return {text:n.innerText, alt:img?.alt, src:img?.src.slice(0,160), rect:r.toJSON()};})()`);
  const ib=ibBefore.rect; const ix=ib.x+ib.width/2, iy=ib.y+ib.height/2;
  await p.mouse('mouseMoved',ix,iy,{button:'none'}); await sleep(650);
  const ibHover=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-button-node"]'); const img=[...n.querySelectorAll('img')].find(i=>i.className.includes('object-contain')); return {text:n.innerText, alt:img?.alt, src:img?.src.slice(0,160)};})()`);
  await p.clickAt(ix,iy); await sleep(700);
  const ibOn=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-button-node"]'); const img=[...n.querySelectorAll('img')].find(i=>i.className.includes('object-contain')); return {text:n.innerText, alt:img?.alt, src:img?.src.slice(0,160),monitor:document.querySelector('.react-flow__node[data-id="demo-controls-monitor"]')?.innerText};})()`);
  await p.clickAt(ix,iy); await sleep(700);
  const ibOff=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-button-node"]'); const img=[...n.querySelectorAll('img')].find(i=>i.className.includes('object-contain')); return {text:n.innerText, alt:img?.alt};})()`);
  out.imageButton={before:ibBefore, hover:ibHover, on:ibOn, off:ibOff};

  // 3) image node
  await focusNode('⑥ 图片节点示例',{exact:true}); await h.closeInspector(); await sleep(500);
  const imBefore=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const img=n.querySelector('img'); return {fit:getComputedStyle(img).objectFit,nw:img.naturalWidth,nh:img.naturalHeight,complete:img.complete,rect:img.getBoundingClientRect().toJSON()};})()`);
  await p.mouse('mouseMoved',imBefore.rect.x+imBefore.rect.width/2, imBefore.rect.y+imBefore.rect.height/2,{button:'none'}); await sleep(500);
  const coverPos=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const b=[...n.querySelectorAll('button')].find(b=>b.title.includes('铺满裁切')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,title:b.title};})()`);
  if(coverPos) { await p.clickAt(coverPos.x,coverPos.y); await sleep(600); }
  const imAfterCover=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const img=n.querySelector('img'); return {fit:img?getComputedStyle(img).objectFit:null, btns:[...n.querySelectorAll('button')].map(b=>b.title)};})()`);
  const eyePos=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const b=[...n.querySelectorAll('button')].find(b=>b.title.includes('大图预览')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(eyePos) { await p.clickAt(eyePos.x,eyePos.y); await sleep(700); }
  const lightbox=await p.evalv(`(()=>{const fixed=[...document.querySelectorAll('div.fixed')].filter(e=>e.getBoundingClientRect().width>0); const root=fixed[fixed.length-1]; return {open:fixed.length>0, text:root?root.innerText.slice(0,140):'', imgs:root?[...root.querySelectorAll('img')].map(i=>({nw:i.naturalWidth,nh:i.naturalHeight})):[]};})()`);
  await p.key('Escape','Escape'); await sleep(500);
  const lightboxAfterEsc=await p.evalv(`(()=>{const fixed=[...document.querySelectorAll('div.fixed')].filter(e=>e.getBoundingClientRect().width>0); return fixed.length;})()`);
  out.imageNode={before:imBefore, coverPos, afterCover:imAfterCover, lightbox, lightboxFixedAfterEsc:lightboxAfterEsc};

  // 4) var-morph
  await focusNode('④ vars 驱动形态演示',{exact:true}); await h.closeInspector(); await sleep(500);
  const vmState=async()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const r=n.getBoundingClientRect(); return {text:n.innerText, rect:{x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)}};})()`);
  const vm0=await vmState();
  await h.clickNode('demo-var-morph','放大宽高'); await sleep(700); const vmEnlarge=await vmState();
  await h.clickNode('demo-var-morph','还原宽高'); await sleep(700); const vmRestore=await vmState();
  await h.clickNode('demo-var-morph','切 type/色'); await sleep(700); const vmStyle=await vmState();
  await h.clickNode('demo-var-morph','重置'); await sleep(700); const vmReset1=await vmState();
  await h.clickNode('demo-var-morph','pos.x +80'); await sleep(900); const vmMove=await vmState();
  await h.clickNode('demo-var-morph','重置'); await sleep(900); const vmReset2=await vmState();
  out.varMorph={initial:vm0,enlarge:vmEnlarge,restoreHeight:vmRestore,style:vmStyle,reset1:vmReset1,move:vmMove,reset2:vmReset2};

  // 5) all-in-one tabs
  await focusNode('e.g. 全能控件用法百科（点页签切换）',{exact:true}); await h.closeInspector(); await sleep(500);
  const ai0=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); return {text:n.innerText.slice(0,2600), buttons:[...n.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean).slice(0,30)};})()`);
  const tabs=[];
  for(const tab of ['UI 块','脚本 API','联动/边','正文/MCP']){
    const pos=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const b=[...n.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect(); return r.width>0&&r.height>0&&(b.innerText||'').trim()===${JSON.stringify(tab)};}); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,text:b.innerText.trim(),topOk:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b};})()`);
    if(!pos){tabs.push({tab,missing:true}); continue;}
    if(!pos.topOk){ await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()===${JSON.stringify(tab)}); if(b)b.scrollIntoView({block:'center'});})()`); await sleep(600); }
    await p.clickAt(pos.x,pos.y); await sleep(700);
    const after=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); return n.innerText.slice(0,2000);})()`);
    tabs.push({tab,pos,after});
  }
  out.allInOne={initialText:ai0.text.slice(0,1400), buttons:ai0.buttons, tabs};
  out.errors=p.errors; out.bad=p.bad;
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad; console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }

