import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(1000); }
  const ids=['demo-pad2d-node','demo-var-morph','eg-all-in-one','eg-reactive-onchange','eg-fetch-card','eg-git-gateway','demo-flow-source','demo-flow-aggregator','demo-flow-checklist','demo-image-node','demo-video-node','demo-pdf-reader','eg-pi-agent','sem-source','sem-fanout','sem-fanin'];
  const out=await p.evalv(`(()=>{const ids=${JSON.stringify(ids)}; const res={}; for(const id of ids){const n=document.querySelector('.react-flow__node[data-id="'+id+'"]'); if(!n){res[id]=null;continue;} res[id]={text:n.innerText.slice(0,500),buttons:[...n.querySelectorAll('button')].map(b=>(b.innerText||b.getAttribute('aria-label')||b.title||'').trim()).filter(Boolean).slice(0,20),inputs:[...n.querySelectorAll('input,textarea')].map(e=>({tag:e.tagName,type:e.type,placeholder:e.placeholder,value:(e.value||'').slice(0,60)}))};} return res;})()`);
  console.log(JSON.stringify(out,null,2));
} finally { await p.close(); }
