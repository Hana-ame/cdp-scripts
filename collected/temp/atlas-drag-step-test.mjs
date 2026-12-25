import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={steps:[]};
const rect=async()=>JSON.parse(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const cs=getComputedStyle(n); const r=n.getBoundingClientRect(); return JSON.stringify({x:+r.x.toFixed(2),y:+r.y.toFixed(2),td:cs.transitionDuration,drag:n.classList.contains('atlas-node-dragging'),nativeDrag:n.classList.contains('dragging')});})()`));
try{
  const nr=await rect(); out.initial=nr;
  const pressX=nr.x+161.5, pressY=nr.y+20;
  await p.mouse('mouseMoved',pressX,pressY,{button:'none'}); await p.mouse('mousePressed',pressX,pressY); await sleep(80);
  await p.mouse('mouseMoved',pressX+15,pressY+10,{buttons:1}); await sleep(40);
  const base=await rect(); out.baseAfterThreshold=base;
  for (const [dx,dy] of [[10,5],[20,10],[40,20],[60,40]]) {
    await p.mouse('mouseMoved',pressX+15+dx,pressY+10+dy,{buttons:1}); await sleep(30);
    const r=await rect(); out.steps.push({pointerDelta:{dx,dy},nodeDelta:{dx:+(r.x-base.x).toFixed(2),dy:+(r.y-base.y).toFixed(2)},td:r.td,drag:r.drag,nativeDrag:r.nativeDrag});
  }
  await p.mouse('mouseReleased',pressX+75,pressY+50); await sleep(400);
  const rel=await rect(); out.release={dx:+(rel.x-base.x).toFixed(2),dy:+(rel.y-base.y).toFixed(2),td:rel.td,drag:rel.drag,nativeDrag:rel.nativeDrag};
  await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'z',code:'KeyZ',ctrlKey:true,bubbles:true,cancelable:true}))`); await sleep(900);
  out.afterUndo=await rect();
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();
