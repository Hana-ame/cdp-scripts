import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas();
await p.evalv(`(()=>{const btns=[...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0}); const close=btns.find(b=>/关闭/.test(b.getAttribute('title')||b.getAttribute('aria-label')||'')); return close?.getAttribute('title')||null;})()`);
// press Escape real and wait
await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}))`); await p.sleep(900);
const r=await p.evalv(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const zoom=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='放大'); const zr=zoom?.getBoundingClientRect(); const ztop=zr?document.elementFromPoint(zr.x+zr.width/2,Math.min(innerHeight-1,zr.y+zr.height/2)):null; const se=document.querySelector('input[placeholder*="Chunk"]'); return JSON.stringify({inner:[innerWidth,innerHeight],searchInput:se?vis(se):null,nodesDom:document.querySelectorAll('.react-flow__node').length,zoom:zr?{x:zr.x,y:zr.y,w:zr.width,h:zr.height,top:ztop?.tagName+'.'+(ztop?.className?.toString?.().slice(0,80)||'')}:null,tf:document.querySelector('.react-flow__viewport')?.style.transform});})()`);
console.log(r);
await p.close();