import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas();
await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="Chunk"]'); e?.focus();})()`); await p.key('Escape','Escape'); await p.sleep(700);
const r=await p.evalv(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const se=document.querySelector('input[placeholder*="Chunk"]'); const zoom=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='放大'); const zr=zoom?.getBoundingClientRect(); const ztop=zr?document.elementFromPoint(zr.x+zr.width/2,zr.y+zr.height/2):null; return JSON.stringify({inner:[innerWidth,innerHeight],searchInput:se?vis(se):null,zoom:zr?{x:zr.x,y:zr.y,w:zr.width,h:zr.height,top:ztop?.tagName+'.'+(ztop?.className?.toString?.().slice(0,60)||'')}:null});})()`);
console.log(r);
await p.close();