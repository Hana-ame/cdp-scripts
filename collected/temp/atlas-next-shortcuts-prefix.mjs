import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:9000,isolated:false,reuseUrl:'atlas-e2e-fix-20261225'});
await p.send('Page.bringToFront'); await sleep(1200);
const out={};
try{
  out.url=await p.evalv('location.href');
  out.scripts=await p.evalv(`JSON.stringify([...document.scripts].map(s=>s.src).filter(Boolean).slice(-5))`);
  out.mockBanner=await p.evalv(`document.body.innerText.includes('静态演示模式')||document.body.innerText.includes('检测不到后端')`);
  out.nodeCountDom=await p.evalv(`document.querySelectorAll('.react-flow__node').length`);
  out.buttons=await p.evalv(`JSON.stringify([...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0}).map(b=>({t:(b.getAttribute('title')||b.getAttribute('aria-label')||b.innerText||'').trim().slice(0,40)})).filter(x=>x.t).slice(0,80))`);
  // fetch state helper
  const getState=async()=>JSON.parse(await p.evalv(`fetch('/api/rooms/atlas-e2e-fix-20261225/agent/state?full=1').then(r=>r.text())`));
  const count=async()=>{const d=await getState(); return {nodes:Object.keys(d.blueprint.nodes).length,edges:Object.keys(d.blueprint.edges).length,rev:d.revision};};
  out.before=await count();
  // Ctrl+K
  await p.key('k','KeyK',2); await sleep(500);
  out.searchOpened=await p.evalv(`!![...document.querySelectorAll('input')].find(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(e.placeholder||'').includes('Chunk 坐标')})`);
  await p.key('Escape','Escape'); await sleep(250);
  // zoom in via toolbar
  const zoomBtn=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&((b.getAttribute('title')||'').includes('放大')||b.getAttribute('aria-label')==='放大')}); if(!b)return null; const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,title:b.title||b.getAttribute('aria-label')});})()`);
  out.zoomBtn=zoomBtn;
  const tf=async()=>await p.evalv(`document.querySelector('.react-flow__viewport')?.style.transform||null`);
  out.tf0=await tf();
  if(zoomBtn){const z=JSON.parse(zoomBtn); await p.clickAt(z.x,z.y); await sleep(400);}
  out.tfAfterZoom=await tf();
  await p.key('f','KeyF'); await sleep(500);
  out.tfAfterF=await tf();
  // select demo-image-node via Ctrl+K search
  await p.key('k','KeyK',2); await sleep(300);
  const inp=await p.evalv(`(()=>{const e=[...document.querySelectorAll('input')].find(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(e.placeholder||'').includes('Chunk 坐标')}); if(!e)return null; const r=e.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`);
  if(inp){const q=JSON.parse(inp); await p.clickAt(q.x,q.y); await p.typeText('demo-image-node'); await sleep(600); await p.key('Enter','Enter'); await sleep(1000);}
  out.afterJumpSelected=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')).slice(0,10))`);
  out.afterJumpCount=await count();
  // synthetic Ctrl+D (avoid browser bookmark UI)
  await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'d',code:'KeyD',ctrlKey:true,bubbles:true,cancelable:true}))`);
  await sleep(700);
  out.afterCtrlD=await count();
  out.statusAfterCtrlD=await p.evalv(`document.body.innerText.match(/已整体复制[^\\n]*/)?.[0]||null`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.log('ERR',e.stack||e); console.log(JSON.stringify(out,null,2)); }
// keep tab open for next tests (do not close)
process.exit(0);