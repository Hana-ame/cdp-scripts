import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  const textOf=(id)=>p.evalv(`document.querySelector('.react-flow__node[data-id="${id}"]')?.innerText||null`);
  // A. proxy_http GET actual response
  await h.focus('纯正文 Markdown'); await h.closeInspector(); await sleep(400);
  const reqStart=p.requests.length;
  const mdBtn=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('proxy_http GET')); const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top))};})()`);
  await p.clickAt(mdBtn.x,mdBtn.y); await sleep(6000);
  out.proxyClick=mdBtn;
  out.proxyReqs=p.requests.slice(reqStart).filter(r=>!String(r.url).includes('/ws')).map(r=>({status:r.status,url:String(r.url).replace('http://127.0.0.1:8787','')}));
  out.markdownAfter=await textOf('eg-markdown-buttons');
  // B. undo / redo via number source +10
  await h.focus('② 上游数据源：数值发生器'); await h.closeInspector(); await sleep(400);
  out.sourceBefore=await textOf('demo-flow-source');
  const plus=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-source"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='+10'); const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(plus.x,plus.y); await sleep(700); out.sourceAfterPlus=await textOf('demo-flow-source');
  await p.key('z','KeyZ',2); await sleep(800); out.sourceAfterUndo=await textOf('demo-flow-source');
  await p.key('y','KeyY',2); await sleep(800); out.sourceAfterRedo=await textOf('demo-flow-source');
  // C. drag node (image node) check transform changes and undo
  await h.focus('⑥ 图片节点示例'); await h.closeInspector(); await sleep(500);
  const before=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=n.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+14,transform:n.style.transform};})()`);
  await p.drag(before.x,before.y,before.x+90,before.y+50,15); await sleep(700);
  const after=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=n.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+14,transform:n.style.transform};})()`);
  out.dragImage={before,after,moved:before.transform!==after.transform};
  await p.key('z','KeyZ',2); await sleep(700);
  out.afterUndoDrag=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); return n.style.transform;})()`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally{await p.close();}