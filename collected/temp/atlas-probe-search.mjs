import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
try{
  out.inp=await p.evalv(`(()=>{const e=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')); if(!e)return null; const r=e.getBoundingClientRect(); return JSON.stringify({val:e.value,vis:r.width>0,x:r.x,y:r.y,w:r.width,focused:document.activeElement===e});})()`);
  out.bodyTop=await p.evalv(`document.body.innerText.slice(0,600)`);
  out.dialog=await p.evalv(`JSON.stringify([...document.querySelectorAll('[role="dialog"]')].map(d=>({txt:d.innerText.slice(0,500)})))`);
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();
