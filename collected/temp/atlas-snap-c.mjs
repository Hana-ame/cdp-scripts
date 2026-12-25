import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  for(const q of ['2D Pad 拖动板','四态图片按钮','图片节点示例']){
    await h.focus(q); await sleep(400); await h.closeInspector(); await sleep(400);
    const info=await p.evalv(`(()=>{const nodes=[...document.querySelectorAll('.react-flow__node')].filter(n=>(n.innerText||'').includes(${JSON.stringify(q)})); return nodes.map(n=>({id:n.getAttribute('data-id'),html:n.innerHTML.slice(-1800)}));})()`);
    console.log('===',q,JSON.stringify(info,null,2).slice(0,2200));
  }
}finally{await p.close();}
