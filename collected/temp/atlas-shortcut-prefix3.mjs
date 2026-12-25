import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const out={};
const synthKey=(key,code,opts={})=>p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(key)},code:${JSON.stringify(code)},bubbles:true,cancelable:true,...${JSON.stringify(opts)}}))`);
try{
  const getCounts=async()=>JSON.parse(await p.evalv(`fetch('/api/rooms/atlas-e2e-fix-20261225/agent/state?full=1').then(r=>r.text()).then(t=>{const d=JSON.parse(t);return JSON.stringify({nodes:Object.keys(d.blueprint.nodes).length,edges:Object.keys(d.blueprint.edges).length,rev:d.revision});})`));
  const tf=async()=>await p.evalv(`document.querySelector('.react-flow__viewport')?.style.transform`);
  await p.key('Escape','Escape'); await sleep(600);
  // zoom in, then test F and 0
  const z=JSON.parse(await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('title')||'')==='放大'); const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
  await p.clickAt(z.x,z.y); await sleep(450);
  out.afterZoom=await tf();
  await p.evalv(`document.activeElement?.blur?.()`);
  await p.key('f','KeyF'); await sleep(500);
  out.afterRealF=await tf();
  await p.clickAt(z.x,z.y); await sleep(450);
  out.afterZoom2=await tf();
  await p.evalv(`document.activeElement?.blur?.()`);
  await p.key('0','Digit0'); await sleep(500);
  out.afterReal0=await tf();
  // open search via synthetic Ctrl+K
  await synthKey('k','KeyK',{ctrlKey:true}); await sleep(450);
  out.searchOpen=await p.evalv(`!!(()=>{const e=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0); if(e){e.focus(); return e;} return null;})()`);
  await p.typeText('demo-image-node'); await sleep(700);
  out.rows=await p.evalv(`(()=>{const inp=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')); const cont=inp?.parentElement?.parentElement?.parentElement; return cont?cont.innerText.slice(0,400):'';})()`);
  await p.key('Enter','Enter'); await sleep(900);
  out.afterEnter=await p.evalv(`(()=>{const inp=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0); const node=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=node?.getBoundingClientRect(); return JSON.stringify({searchStillOpen:!!inp,nodeRect:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null,bodyInspector:document.body.innerText.includes('demo-image-node')||document.body.innerText.includes('图片节点示例')});})()`);
  // find close inspector button text/title
  out.inspectButtons=await p.evalv(`JSON.stringify([...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&(b.getAttribute('title')||b.getAttribute('aria-label')||'').match(/关闭|编辑|检查/)}).map(b=>({t:b.getAttribute('title')||b.getAttribute('aria-label')||b.innerText.slice(0,20),x:b.getBoundingClientRect().x,y:b.getBoundingClientRect().y})).slice(0,12))`);
  // click close inspector likely button title 关闭
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect();const t=b.getAttribute('title')||b.getAttribute('aria-label')||''; return r.width>0&&/关闭.*(编辑|检查|侧栏|面板)/.test(t);}); if(b){b.click(); return b.getAttribute('title')||b.getAttribute('aria-label');} return null;})()`); await sleep(350);
  out.afterCloseInspector=await p.evalv(`(()=>{const node=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=node?.getBoundingClientRect(); return r?JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height}):null;})()`);
  const nr=JSON.parse(out.afterCloseInspector);
  if(nr){await p.clickAt(nr.x+nr.w/2,nr.y+nr.h/2); await sleep(500);}
  out.selected=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')).slice(0,10))`);
  out.beforeCtrlD=await getCounts();
  await synthKey('d','KeyD',{ctrlKey:true}); await sleep(700);
  out.afterCtrlD=await getCounts();
  out.statusAfterCtrlD=await p.evalv(`document.body.innerText.match(/已整体复制[^\\n]*/)?.[0]||null`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
}catch(e){console.log('ERR',e.stack||e);}
console.log(JSON.stringify(out,null,2));
await p.close();