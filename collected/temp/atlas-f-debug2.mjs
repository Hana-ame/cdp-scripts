import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tf=async()=>await p.evalv(`document.querySelector('.react-flow__viewport')?.style.transform`);
await p.evalv(`window.__fdbg=[]; window.addEventListener('keydown',e=>window.__fdbg.push({key:e.key,prevented:e.defaultPrevented,tag:e.target?.tagName,isCE:e.target?.isContentEditable}),false);`);
const z=JSON.parse(await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('title')||'')==='放大'); const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
await p.clickAt(z.x,z.y); await sleep(700); const before=await tf(); console.log('before',before);
const ret=await p.evalv(`(()=>{const ev=new KeyboardEvent('keydown',{key:'f',code:'KeyF',bubbles:true,cancelable:true}); const r=window.dispatchEvent(ev); return JSON.stringify({ret:r,prevented:ev.defaultPrevented,key:ev.key,target:ev.target?.constructor?.name});})()`);
console.log('dispatch',ret); await sleep(1000);
console.log('after',await tf(), await p.evalv(`JSON.stringify(window.__fdbg)`));
// direct synthetic 0 too
await sleep(100);
const ret0=await p.evalv(`(()=>{const ev=new KeyboardEvent('keydown',{key:'0',code:'Digit0',bubbles:true,cancelable:true}); window.dispatchEvent(ev); return JSON.stringify({prevented:ev.defaultPrevented});})()`);
await sleep(900); console.log('after0',ret0,await tf(), await p.evalv(`JSON.stringify(window.__fdbg)`));
await p.close();