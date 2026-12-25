import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await p.evalv(`window.__dbg=[]; ['mousedown','mouseup','click','keydown','focusin'].forEach(t=>document.addEventListener(t,e=>window.__dbg.push(t+':'+(e.target?.tagName||'')+':'+((e.target?.getAttribute?.('placeholder')||e.target?.className?.toString?.()||'').slice(0,20))),true));`);
const inp=JSON.parse(await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="Chunk"]'); const r=e.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
await p.clickAt(inp.x,inp.y); await sleep(300);
console.log('after click',await p.evalv(`JSON.stringify({dbg:window.__dbg,active:document.activeElement?.tagName+' '+(document.activeElement?.getAttribute?.('placeholder')||''),val:document.querySelector('input[placeholder*="Chunk"]')?.value})`));
await p.key('a','KeyA'); await sleep(200);
console.log('after key',await p.evalv(`JSON.stringify({dbg:window.__dbg,active:document.activeElement?.tagName})`));
await p.close();