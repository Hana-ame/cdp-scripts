import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  for(const q of ['textarea + onChange','全能控件用法百科','Fetch 执行卡 · /fn']){
    await h.focus(q); await sleep(400); await h.closeInspector(); await sleep(400);
    const r=await p.evalv(`(()=>{const rows=[...document.querySelectorAll('.react-flow__node')].filter(n=>(n.innerText||'').includes(${JSON.stringify(q)})); return rows.map(n=>{const root=n.querySelector('div'); const kids=[...n.querySelectorAll('*')].map(e=>({tag:e.tagName,cls:String(e.className).slice(0,60),sh:e.scrollHeight,ch:e.clientHeight,rect:e.getBoundingClientRect().toJSON()})).filter(x=>x.sh>x.ch+2).slice(0,8); return {id:n.getAttribute('data-id'),node:n.getBoundingClientRect().toJSON(),overflowing:kids};});})()`);
    console.log(q, JSON.stringify(r,null,2));
  }
}finally{await p.close();}
