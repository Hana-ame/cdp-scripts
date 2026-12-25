import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
try{
  out.cand=await p.evalv(`(()=>{const els=[...document.querySelectorAll('button,li,[role="option"],[role="button"],div')].filter(el=>{const r=el.getBoundingClientRect(); return r.width>0&&r.height>0&&r.width<700&&r.height<160&&(el.innerText||'').includes('图片节点示例');}); els.sort((a,b)=>{const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect(); return ra.width*ra.height-rb.width*rb.height;}); if(!els.length)return 'none'; const el=els[0]; const r=el.getBoundingClientRect(); return JSON.stringify({tag:el.tagName,cls:(el.className||'').toString().slice(0,80),x:r.x,y:r.y,w:r.width,h:r.height,txt:el.innerText.slice(0,80)});})()`);
  if(out.cand!=='none'){
    const c=JSON.parse(out.cand); await p.clickAt(c.x+c.w/2,c.y+c.h/2); await sleep(1200);
    out.rect=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); if(!n)return 'missing'; const r=n.getBoundingClientRect(); return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height});})()`);
    out.modalStill=await p.evalv(`!![...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0)`);
  }
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();
