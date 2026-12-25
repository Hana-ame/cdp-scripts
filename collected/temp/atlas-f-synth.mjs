import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tf=async()=>await p.evalv(`document.querySelector('.react-flow__viewport')?.style.transform`);
const z=JSON.parse(await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('title')||'')==='放大'); const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
const out={};
await p.clickAt(z.x,z.y); await sleep(600); out.zoomed=await tf();
await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'f',code:'KeyF',bubbles:true,cancelable:true}))`); await sleep(900);
out.afterSynthF=await tf();
// state check
out.state=await p.evalv(`fetch('/api/rooms/atlas-e2e-fix-20261225/agent/state?full=1').then(r=>r.text()).then(t=>{const d=JSON.parse(t);return JSON.stringify({nodes:Object.keys(d.blueprint.nodes).length,edges:Object.keys(d.blueprint.edges).length,rev:d.revision});})`);
console.log(JSON.stringify(out,null,2));
await p.close();