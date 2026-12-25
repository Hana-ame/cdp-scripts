import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
const h=attach(p);
const out={};
async function focusNode(q,{exact=false}={}){
  for(let a=0;a<3;a++){
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
    const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(q)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(650);
    const needle=JSON.stringify(q); const cmp=exact?`t===${needle}`:`t.includes(${needle})`;
    const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>{const t=(b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim(); return ${cmp};}); if(!hit)return false; hit.click(); return true;})()`); if(!clicked) continue; await sleep(2600); return true;
  }
  throw new Error('focusNode failed '+q);
}
const nt=async(id)=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  // 1) Markdown script button
  await focusNode('e.g. 纯正文 Markdown + buttons[] 静态按钮卡',{exact:true}); await h.closeInspector(); await sleep(500);
  const mdBefore={text:await nt('eg-markdown-buttons'),monitor:await nt('demo-controls-monitor')};
  const mdBtn=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='script 按钮 (+1 & 改区色)'); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,topOk:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b};})()`);
  if(mdBtn&&mdBtn.topOk){ await p.clickAt(mdBtn.x,mdBtn.y); await sleep(900); }
  out.markdown={before:mdBefore,btn:mdBtn,after:{text:await nt('eg-markdown-buttons'),monitor:await nt('demo-controls-monitor'),status:(await p.evalv('document.body.innerText')).split('\n').filter(l=>/已|错误|返回/.test(l)).slice(-5)}};
  // 2) 2D Pad
  await focusNode('⑨ 2D Pad 拖动板示例',{exact:true}); await h.closeInspector(); await sleep(500);
  const padInfo=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); const pad=[...n.querySelectorAll('div')].find(d=>typeof d.className==='string'&&d.className.includes('cursor-crosshair')&&d.className.includes('rounded-xl')); const r=pad.getBoundingClientRect(); return {rect:r.toJSON(),inputs:[...n.querySelectorAll('input')].map(i=>i.value),text:n.innerText};})()`);
  const padR=padInfo.rect; const sx=padR.x+padR.width*0.625, sy=padR.y+padR.height*0.575, tx=padR.x+padR.width*0.2, ty=padR.y+padR.height*0.2;
  await p.drag(sx,sy,tx,ty,18); await sleep(700);
  const padAfterDrag=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); return {inputs:[...n.querySelectorAll('input')].map(i=>i.value),text:n.innerText,monitor:document.querySelector('.react-flow__node[data-id="demo-controls-monitor"]')?.innerText};})()`);
  const cx=padR.x+padR.width/2, cy=padR.y+padR.height/2; await p.mouse('mouseMoved',cx,cy,{button:'none'}); await p.mouse('mousePressed',cx,cy); await p.mouse('mouseReleased',cx,cy); await sleep(80); await p.mouse('mousePressed',cx,cy,{clickCount:2}); await p.mouse('mouseReleased',cx,cy,{clickCount:2}); await sleep(600);
  const padAfterDbl=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); return {inputs:[...n.querySelectorAll('input')].map(i=>i.value),text:n.innerText};})()`);
  out.pad={before:{inputs:padInfo.inputs,text:padInfo.text.slice(-160)},afterDrag:{inputs:padAfterDrag.inputs,text:padAfterDrag.text.slice(-160),monitor:padAfterDrag.monitor?.slice(-200)},afterDbl:{inputs:padAfterDbl.inputs,text:padAfterDbl.text.slice(-160)}};
  // 3) Image node fit + lightbox
  await focusNode('⑥ 图片节点示例',{exact:true}); await h.closeInspector(); await sleep(500);
  const imBefore=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const img=n.querySelector('img'); return {fit:getComputedStyle(img).objectFit,nw:img.naturalWidth,nh:img.naturalHeight,complete:img.complete,rect:img.getBoundingClientRect().toJSON()};})()`);
  await p.mouse('mouseMoved',imBefore.rect.x+imBefore.rect.width/2, imBefore.rect.y+imBefore.rect.height/2,{button:'none'}); await sleep(500);
  const cover=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const b=[...n.querySelectorAll('button')].find(b=>b.title.includes('铺满裁切')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,title:b.title};})()`);
  if(cover){ await p.clickAt(cover.x,cover.y); await sleep(500); }
  const fitAfter=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const img=n.querySelector('img'); return img?getComputedStyle(img).objectFit:null;})()`);
  const eye=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const b=[...n.querySelectorAll('button')].find(b=>b.title.includes('大图预览')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(eye){ await p.clickAt(eye.x,eye.y); await sleep(600); }
  const lightbox=await p.evalv(`(()=>{const fixed=[...document.querySelectorAll('div.fixed')].filter(e=>e.getBoundingClientRect().width>0); return fixed.length;})()`);
  await p.key('Escape','Escape'); await sleep(500);
  out.imageNode={before:{fit:imBefore.fit,nw:imBefore.nw,nh:imBefore.nh,complete:imBefore.complete},cover,fitAfter,lightboxFixedOpen:lightbox,lightboxFixedAfterEsc:await p.evalv(`(()=>[...document.querySelectorAll('div.fixed')].filter(e=>e.getBoundingClientRect().width>0).length)()`)};
  // 4) FSM lifecycle + clear
  await focusNode('状态 A：IDLE 待机'); await h.closeInspector(); await sleep(400);
  const mon0=await nt('fsm-monitor');
  await h.clickNode('fsm-idle','▶ 启动',{exact:false}); await sleep(1000); const mon1=await nt('fsm-monitor');
  await focusNode('状态 B：RUNNING 运行中'); await h.closeInspector(); await sleep(400);
  const run1=await nt('fsm-running');
  await h.clickNode('fsm-running','⏸ 暂停',{exact:false}); await sleep(1000); const mon2=await nt('fsm-monitor');
  await focusNode('状态 C：PAUSED 已暂停'); await h.closeInspector(); await sleep(400);
  await h.clickNode('fsm-paused','▶ 恢复',{exact:false}); await sleep(1000); const mon3=await nt('fsm-monitor');
  await focusNode('状态 B：RUNNING 运行中'); await h.closeInspector(); await sleep(400);
  await h.clickNode('fsm-running','✓ 完成',{exact:false}); await sleep(1000); const mon4=await nt('fsm-monitor');
  await focusNode('状态 D：DONE 已完成'); await h.closeInspector(); await sleep(400);
  await h.clickNode('fsm-done','↻ 重新开始',{exact:false}); await sleep(1000); const mon5=await nt('fsm-monitor');
  await focusNode('状态机监视器 · 转移日志'); await h.closeInspector(); await sleep(400);
  await h.clickNode('fsm-monitor','清空日志',{exact:false}); await sleep(700); const monClear=await nt('fsm-monitor');
  out.fsm={mon0,mon1,mon2,mon3,mon4,mon5,monClear,run1:run1?.slice(0,220)};
  // 5) canvas node drag + wheel zoom + pan
  await focusNode('④ vars 驱动形态演示'); await h.closeInspector(); await sleep(400);
  const rectNode=async()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const r=n.getBoundingClientRect(); return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)};})()`);
  const beforeDrag=await rectNode();
  await p.drag(beforeDrag.x+beforeDrag.w/2, beforeDrag.y+10, beforeDrag.x+beforeDrag.w/2+90, beforeDrag.y+50, 16); await sleep(700);
  const afterDrag=await rectNode();
  const tf=async()=>p.evalv(`document.querySelector('.react-flow__viewport')?.style.transform||''`);
  const tf0=await tf();
  const vp=await p.evalv(`(()=>{const r=document.querySelector('.react-flow').getBoundingClientRect(); return {x:r.x+r.width-120,y:r.y+r.height-120};})()`);
  await p.mouse('mouseMoved',vp.x,vp.y,{button:'none'}); await p.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:vp.x,y:vp.y,deltaX:0,deltaY:-240}); await sleep(700);
  const tf1=await tf();
  await p.drag(vp.x,vp.y,vp.x-120,vp.y-60,14); await sleep(600);
  const tf2=await tf();
  out.canvas={beforeDrag,afterDrag,delta:{x:+(afterDrag.x-beforeDrag.x).toFixed(1),y:+(afterDrag.y-beforeDrag.y).toFixed(1)},tf0,tf1,tf2};
  out.errors=p.errors; out.bad=p.bad.slice(0,10);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad.slice(0,10); console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }
