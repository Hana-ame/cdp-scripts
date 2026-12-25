import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const out={};
try{
  const getCounts=async()=>JSON.parse(await p.evalv(`fetch('/api/rooms/atlas-e2e-fix-20261225/agent/state?full=1').then(r=>r.text()).then(t=>{const d=JSON.parse(t);return JSON.stringify({nodes:Object.keys(d.blueprint.nodes).length,edges:Object.keys(d.blueprint.edges).length,rev:d.revision});})`));
  const tf=async()=>await p.evalv(`document.querySelector('.react-flow__viewport')?.style.transform`);
  // close any modal
  await p.key('Escape','Escape'); await sleep(200);
  // zoom in, then test F
  const z=JSON.parse(await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('title')||'')==='放大'); const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
  await p.clickAt(z.x,z.y); await sleep(450);
  out.afterZoom=await tf();
  await p.key('f','KeyF'); await sleep(500);
  out.afterRealF=await tf();
  await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'0',code:'Digit0',bubbles:true,cancelable:true}))`); await sleep(400);
  out.afterSynthetic0=await tf();
  // open search, type node id, Enter
  await p.key('k','KeyK',2); await sleep(350);
  out.searchOpen=await p.evalv(`!![...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0)`);
  await p.evalv(`(()=>{const e=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0); e.focus(); return 'focused';})()`);
  await p.typeText('demo-image-node'); await sleep(700);
  out.searchResults=await p.evalv(`(()=>{const root=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标'))?.closest('.fixed')||document; return [...root.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>(b.innerText||'').trim().slice(0,60)).filter(Boolean).slice(0,10);})()`);
  await p.key('Enter','Enter'); await sleep(1000);
  out.searchAfterEnter=await p.evalv(`(()=>{const inp=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0); const node=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=node?.getBoundingClientRect(); const close=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.getAttribute('title')==='关闭编辑面板'); return JSON.stringify({searchStillOpen:!!inp,nodeRect:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null,closeInspector:!!close,bodyHasInspector:document.body.innerText.includes('关闭编辑面板')||document.body.innerText.includes('编辑')});})()`);
  // close inspector if open
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.getAttribute('title')==='关闭编辑面板'); if(b)b.click();})()`); await sleep(350);
  // click node center to actually select it
  const nr=JSON.parse(out.searchAfterEnter).nodeRect;
  out.nodeRect=nr;
  if(nr){ await p.clickAt(nr.x+nr.w/2, nr.y+20); await sleep(450); }
  out.selected=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')).slice(0,10))`);
  out.beforeCtrlD=await getCounts();
  await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'d',code:'KeyD',ctrlKey:true,bubbles:true,cancelable:true}))`); await sleep(600);
  out.afterCtrlD=await getCounts();
  out.statusAfterCtrlD=await p.evalv(`document.body.innerText.match(/已整体复制[^\\n]*/)?.[0]||null`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
}catch(e){console.log('ERR',e.stack||e);}
console.log(JSON.stringify(out,null,2));
await p.close();