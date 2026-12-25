import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-joint2-20261225', { wait: 6500, isolated: true });
const out={};
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;} } })()`); await sleep(120); };
const focusNode=async(query)=>{ for(let a=0;a<3;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(420); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(550); const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); const row=rows.find(b=>b.innerText.includes(${JSON.stringify(query)})); if(!row)return false; row.click(); return true;})()`); if(!clicked) continue; await sleep(2200); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(250); return true;} return false; };
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=5`)) break; await sleep(1000); }
  const items=[
    ['清单','demo-flow-checklist'],['数值源','demo-flow-source'],['汇总','demo-flow-aggregator'],
    ['拖动条','demo-slider-node'],['下游监视','demo-controls-monitor'],['四态图片','demo-image-button-node'],
    ['语义源','sem-source'],['Fan-Out','sem-fanout'],['Fan-In','sem-fanin'],
    ['Markdown','eg-markdown-buttons'],['PDF','demo-pdf-reader'],['视频','demo-video-node'],['图片','demo-image-node'],['GitProxy','eg-git-gateway'],['Pi Agent','eg-pi-agent']
  ];
  out.nodes={};
  for(const [q,id] of items){
    const ok=await focusNode(q);
    out.nodes[id]=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {ok:${ok},missing:true}; const r=n.getBoundingClientRect(); return {ok:${ok},w:Math.round(r.width),h:Math.round(r.height),text:n.innerText.slice(0,600),buttons:[...n.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean).slice(0,14),inputs:n.querySelectorAll('input').length,textareas:n.querySelectorAll('textarea').length,selects:n.querySelectorAll('select').length,media:n.querySelectorAll('img,video,canvas').length,checked:n.querySelectorAll('input:checked').length};})()`);
  }
  out.errors=p.errors; out.bad=p.bad.slice(0,10);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR', e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally { await p.close(); }
