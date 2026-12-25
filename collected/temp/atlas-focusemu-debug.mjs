import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
console.log('before',await p.evalv(`JSON.stringify({vis:document.visibilityState,outer:[outerWidth,outerHeight],inner:[innerWidth,innerHeight]})`));
const r1=await p.send('Emulation.setFocusEmulationEnabled',{enabled:true}); console.log('focusEmu',JSON.stringify(r1));
await sleep(300);
console.log('afteremu',await p.evalv(`JSON.stringify({vis:document.visibilityState,hasFocus:document.hasFocus(),outer:[outerWidth,outerHeight],inner:[innerWidth,innerHeight]})`));
await p.evalv(`window.__dbg=[]; ['mousedown','mouseup','click','keydown','focusin'].forEach(t=>document.addEventListener(t,e=>window.__dbg.push(t+':'+(e.target?.tagName||'')),true));`);
const inp=JSON.parse(await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="Chunk"]'); if(!e)return 'null'; const r=e.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
console.log('inp',inp);
if(inp){await p.clickAt(inp.x,inp.y); await sleep(300); console.log('dbg',await p.evalv(`JSON.stringify({dbg:window.__dbg,active:document.activeElement?.tagName})`));}
await p.close();