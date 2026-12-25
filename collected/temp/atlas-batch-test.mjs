import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
const getState=async()=>JSON.parse(await p.evalv(`fetch('/api/rooms/atlas-e2e-fix-20261225/agent/state?full=1').then(r=>r.text())`));
try{
  const st0=await getState(); out.before={nodes:Object.keys(st0.blueprint.nodes).length,edges:Object.keys(st0.blueprint.edges).length,rev:st0.revision};
  const btn=JSON.parse(await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='框选模式'&&b.getBoundingClientRect().width>0); if(!b)return 'null'; const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
  out.toolBtn=btn;
  await p.clickAt(btn.x,btn.y); await sleep(400);
  out.modeTitle=await p.evalv(`JSON.stringify([...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&/框选/.test(b.getAttribute('title')||'')}).map(b=>b.getAttribute('title')))`);
  out.topAtStart=await p.evalv(`(()=>{const e=document.elementFromPoint(480,245); return e?e.tagName+'.'+(e.className?.toString?.().slice(0,80)||''):'none';})()`);
  await p.drag(480,245,1400,580,22); await sleep(900);
  out.selected=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')))`);
  out.barText=await p.evalv(`(()=>{const bar=[...document.querySelectorAll('div')].find(d=>d.className?.toString?.().includes('bottom-16')&&d.className?.toString?.().includes('translate-x-1/2')&&d.innerText.includes('已选')); return bar?bar.innerText.replace(/\\n/g,' | '):null;})()`);
  // duplicate selected if available
  const dup=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='整体复制'&&b.getBoundingClientRect().width>0); if(!b)return null; const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,dis:b.disabled});})()`);
  out.dupBtn=dup;
  if(dup){
    const d=JSON.parse(dup); await p.clickAt(d.x,d.y); await sleep(1100);
    const st1=await getState(); out.afterDup={nodes:Object.keys(st1.blueprint.nodes).length,edges:Object.keys(st1.blueprint.edges).length,rev:st1.revision};
    out.dupStatus=await p.evalv(`document.body.innerText.match(/已整体复制[^\\n]*/)?.[0]||null`);
    await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'z',code:'KeyZ',ctrlKey:true,bubbles:true,cancelable:true}))`); await sleep(1000);
    const st2=await getState(); out.afterUndo={nodes:Object.keys(st2.blueprint.nodes).length,edges:Object.keys(st2.blueprint.edges).length,rev:st2.revision};
  }
  out.errors=p.errors.slice(-5); out.bad=p.bad.slice(0,5);
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();