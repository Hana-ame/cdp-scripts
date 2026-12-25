import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-20261225',{wait:7500,isolated:true});
const h=attach(p); const out={};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(800); }
  out.toolbarButtons=await p.evalv(`[...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect(); return r.width>0&&r.height>0&&(b.title||b.getAttribute('aria-label'));}).map(b=>({title:b.title||'',aria:b.getAttribute('aria-label')||'',text:(b.innerText||'').trim().slice(0,30)})).slice(0,80)`);
  // title search detail
  await h.clickTitle('定位'); await p.sleep(400);
  await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'世界观设定'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await p.sleep(600);
  out.searchRows=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; return [...root.querySelectorAll('button')].map(b=>({text:(b.innerText||'').replace(/\\n+/g,' | ').slice(0,120),cls:(b.className||'').slice(0,60)})).filter(x=>x.text.includes('世界观'));})()`);
  await p.key('Enter','Enter'); await p.sleep(1600);
  out.afterEnter=await p.evalv(`(()=>{const sel=[...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')); const all=[...document.querySelectorAll('.react-flow__node')].filter(n=>(n.innerText||'').includes('世界观设定')).map(n=>({id:n.getAttribute('data-id'),cls:n.className})); const mask=[...document.querySelectorAll('div.fixed.inset-0')].filter(e=>e.getBoundingClientRect().width>0).length; return {sel,all,mask,bodyTail:document.body.innerText.slice(-300)};})()`);
  // click collab button by title
  const collabBtn=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').includes('实时协同')||(b.title||'').includes('协同')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,title:b.title};})()`);
  out.collabBtn=collabBtn;
  if(collabBtn){ await p.clickAt(collabBtn.x,collabBtn.y); await p.sleep(1000); }
  out.afterCollab=await p.evalv(`(()=>{const overlays=[...document.querySelectorAll('div.fixed.inset-0')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;}).map(e=>(e.innerText||'').replace(/\\n+/g,' | ').slice(0,500)); return {overlays,bodyTail:document.body.innerText.slice(-600)};})()`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally{ await p.close(); }