import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await h.focus('2D Pad 拖动板'); await sleep(400); await h.closeInspector(); await sleep(400);
  console.log('PAD', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); return [...n.querySelectorAll('div')].map(d=>({cls:d.className,cursor:getComputedStyle(d).cursor,rect:d.getBoundingClientRect().toJSON()})).filter(x=>x.cls.includes('touch')||x.cursor==='crosshair'||x.cls.includes('rounded-lg')).slice(0,6);})()`),null,2));
  console.log('PADTEXT', await p.evalv(`document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]').innerText`));
  await h.focus('四态图片按钮'); await sleep(500); await h.closeInspector(); await sleep(400);
  console.log('IMGBTN', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-button-node"]'); const b=n.querySelector('button, [role=button]'); const img=n.querySelector('img'); return {text:n.innerText, btn:b?b.outerHTML.slice(0,600):null, rect:b?b.getBoundingClientRect().toJSON():null, img:img?{src:img.src.slice(0,200),alt:img.alt}:null};})()`),null,2));
  await h.focus('图片节点示例'); await sleep(500); await h.closeInspector(); await sleep(400);
  console.log('IMGNODE', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const img=n.querySelector('img'); const g=n.querySelector('.group\\\\/img')||img?.parentElement; return {text:n.innerText, img:img?{naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,complete:img.complete,fit:getComputedStyle(img).objectFit,rect:img.getBoundingClientRect().toJSON()}:null, groupCls:g?g.className:null};})()`),null,2));
}finally{await p.close();}
