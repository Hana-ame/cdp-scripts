import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:10000,isolated:false,reuseUrl:'atlas-e2e-fix-20261225'});
await p.send('Page.bringToFront'); await sleep(1800);
const out={};
try{
  out.url=await p.evalv('location.href');
  out.script=await p.evalv(`JSON.stringify([...document.scripts].map(s=>s.src).filter(Boolean).slice(-3))`);
  out.mockBanner=await p.evalv(`document.body.innerText.includes('静态演示模式')||document.body.innerText.includes('检测不到后端')`);
  out.nodeCountDom=await p.evalv(`document.querySelectorAll('.react-flow__node').length`);
  const getCounts=async()=>JSON.parse(await p.evalv(`fetch('/api/rooms/atlas-e2e-fix-20261225/agent/state?full=1').then(r=>r.text()).then(t=>{const d=JSON.parse(t);return JSON.stringify({nodes:Object.keys(d.blueprint.nodes).length,edges:Object.keys(d.blueprint.edges).length,rev:d.revision});})`));
  const tf=async()=>await p.evalv(`document.querySelector('.react-flow__viewport')?.style.transform`);
  const synthKey=(key,code,opts={})=>p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(key)},code:${JSON.stringify(code)},bubbles:true,cancelable:true,...${JSON.stringify(opts)}}))`);
  out.before=await getCounts();
  // zoom in then real F
  const z=JSON.parse(await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('title')||'')==='放大'); const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
  await p.clickAt(z.x,z.y); await sleep(500);
  out.afterZoom=await tf();
  await p.evalv(`document.activeElement?.blur?.()`);
  await p.key('f','KeyF'); await sleep(700);
  out.afterRealF=await tf();
  await p.clickAt(z.x,z.y); await sleep(500);
  out.afterZoom2=await tf();
  await p.evalv(`document.activeElement?.blur?.()`);
  await p.key('0','Digit0'); await sleep(700);
  out.afterReal0=await tf();
  // search jump to demo-image-node
  await synthKey('k','KeyK',{ctrlKey:true}); await sleep(450);
  out.searchOpen=await p.evalv(`!!(()=>{const e=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0); if(e){e.focus(); return e;} return null;})()`);
  await p.typeText('demo-image-node'); await sleep(700);
  await p.key('Enter','Enter'); await sleep(1800);
  out.jump=await p.evalv(`(()=>{const node=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=node?.getBoundingClientRect(); const close=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='关闭编辑面板'&&b.getBoundingClientRect().width>0); return JSON.stringify({nodeRect:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null,inspectorOpen:!!close,searchOpen:!![...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0)});})()`);
  // close inspector
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='关闭编辑面板'&&b.getBoundingClientRect().width>0); if(b)b.click();})()`); await sleep(500);
  const nr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=n.getBoundingClientRect(); return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height});})()`);
  out.nodeRect=JSON.parse(nr);
  const r=JSON.parse(nr);
  await p.clickAt(r.x+r.w*0.5, r.y+r.h*0.25); await sleep(600);
  out.selected=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')).slice(0,10))`);
  out.beforeDup=await getCounts();
  await synthKey('d','KeyD',{ctrlKey:true}); await sleep(1000);
  out.afterDup=await getCounts();
  out.dupStatus=await p.evalv(`document.body.innerText.match(/已整体复制[^\\n]*/)?.[0]||null`);
  out.selectedAfterDup=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')).slice(0,10))`);
  // undo duplicate via Ctrl+Z
  await synthKey('z','KeyZ',{ctrlKey:true}); await sleep(1000);
  out.afterUndo=await getCounts();
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
}catch(e){console.log('ERR',e.stack||e); console.log(JSON.stringify(out,null,2));}
await p.close(); process.exit(0);