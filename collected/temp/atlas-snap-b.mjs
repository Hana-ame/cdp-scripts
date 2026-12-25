import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  for(const q of ['textarea + onChange','Fetch 执行卡 · /fn']){
    const ok=await h.focus(q); await sleep(400); await h.closeInspector(); await sleep(400);
    console.log('FOCUS',q,ok);
    console.log(JSON.stringify(await p.evalv(`(()=>{const nodes=[...document.querySelectorAll('.react-flow__node')].filter(n=>(n.innerText||'').includes(${JSON.stringify(q)})); return nodes.map(n=>({id:n.getAttribute('data-id'),text:n.innerText.slice(0,650),buttons:[...n.querySelectorAll('button')].map(b=>(b.innerText||b.title||b.getAttribute('aria-label')||'').trim()).filter(Boolean),fields:[...n.querySelectorAll('input,textarea')].map(e=>({tag:e.tagName,type:e.type,placeholder:e.placeholder,value:(e.value||'').slice(0,80)}))}));})()`),null,2));
  }
}finally{await p.close();}
