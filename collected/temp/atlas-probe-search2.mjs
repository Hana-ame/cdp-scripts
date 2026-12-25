import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
try{
  out.hits=await p.evalv(`JSON.stringify([...document.querySelectorAll('button,li,[role="option"],[role="button"],div')].filter(el=>{const r=el.getBoundingClientRect(); return r.width>0&&r.height>0&&r.width<1000&&(el.innerText||'').includes('demo-image-node');}).slice(0,10).map(el=>{const r=el.getBoundingClientRect(); return {tag:el.tagName,cls:(el.className||'').toString().slice(0,60),x:r.x,y:r.y,w:r.width,h:r.height,txt:(el.innerText||'').trim().slice(0,80)};}))`);
  out.inputBox=await p.evalv(`(()=>{const e=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')); let el=e; const a=[]; for(let i=0;i<5&&el;i++){el=el.parentElement; a.push({tag:el.tagName,cls:(el.className||'').toString().slice(0,80),txt:(el.innerText||'').trim().slice(0,200)});} return JSON.stringify(a);})()`);
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();
