import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
const poll=async(expr,ms=4000,step=150)=>{const t=Date.now(); while(Date.now()-t<ms){if(await p.evalv(expr)) return true; await sleep(step);} return false;};
try{
  // ensure search closed
  await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="Chunk"]'); if(!inp)return; let el=inp; for(let i=0;i<6&&el;i++){el=el.parentElement; const bx=[...el.querySelectorAll('button')].find(b=>b.querySelector('svg.lucide-x')||b.querySelector('.lucide-x')); if(bx){bx.click();return;}}})()`); await sleep(300);
  await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',code:'KeyK',ctrlKey:true,bubbles:true,cancelable:true}))`);
  await poll(`(()=>{const e=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0); if(e){e.focus();return true;}return false;})()`,4000);
  await p.typeText('demo-image-node'); await sleep(600); await p.key('Enter','Enter'); await sleep(1500);
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='关闭编辑面板'&&b.getBoundingClientRect().width>0); if(b)b.click();})()`); await sleep(500);
  const nr=JSON.parse(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=n.getBoundingClientRect(); return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height});})()`));
  out.rect=nr;
  const pressX=nr.x+nr.w*0.5, pressY=nr.y+20;
  await p.mouse('mouseMoved',pressX,pressY,{button:'none'});
  await p.mouse('mousePressed',pressX,pressY);
  await sleep(80);
  await p.mouse('mouseMoved',pressX+15,pressY+10,{buttons:1});
  await sleep(80);
  out.during=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const cs=getComputedStyle(n); return JSON.stringify({cls:n.className,transition:cs.transition,transitionDuration:cs.transitionDuration,rect:(()=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y};})()});})()`);
  await p.mouse('mouseMoved',pressX+60,pressY+40,{buttons:1});
  await sleep(50);
  out.during2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const cs=getComputedStyle(n); const r=n.getBoundingClientRect(); return JSON.stringify({cls:n.className,transitionDuration:cs.transitionDuration,x:r.x,y:r.y});})()`);
  await p.mouse('mouseReleased',pressX+60,pressY+40);
  await sleep(800);
  out.afterRelease=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const cs=getComputedStyle(n); const r=n.getBoundingClientRect(); return JSON.stringify({cls:n.className,transitionDuration:cs.transitionDuration,x:r.x,y:r.y});})()`);
  // undo
  await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'z',code:'KeyZ',ctrlKey:true,bubbles:true,cancelable:true}))`); await sleep(900);
  out.afterUndo=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=n.getBoundingClientRect(); return JSON.stringify({x:r.x,y:r.y});})()`);
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();