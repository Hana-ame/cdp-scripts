import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=40`)) break; await sleep(800); }
  await h.focus('Pi Agent 运行卡'); await h.closeInspector(); await sleep(400);
  out.piGuest=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); return {text:n?.innerText, inputs:[...(n?.querySelectorAll('input,textarea')||[])].map(e=>({ph:e.placeholder,type:e.type,cls:(e.className||'').slice(0,60)})), buttons:[...(n?.querySelectorAll('button')||[])].map(e=>({t:(e.innerText||'').trim().slice(0,30),title:e.title||''}))};})()`);
  // click admin
  const adm=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='管理员'); const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(adm.x,adm.y); await sleep(600);
  out.piAdmin=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); return {text:n?.innerText, inputs:[...(n?.querySelectorAll('input,textarea')||[])].map(e=>({ph:e.placeholder,type:e.type}))};})()`);
  // fetch card
  await h.focus('Fetch / 轮询卡'); await h.closeInspector(); await sleep(400);
  out.fetch=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); return {text:n?.innerText, inputs:[...(n?.querySelectorAll('input,textarea,select')||[])].map(e=>({tag:e.tagName,ph:e.placeholder||'',val:e.value||e.getAttribute('value')||''})), buttons:[...(n?.querySelectorAll('button')||[])].map(e=>({t:(e.innerText||'').trim().slice(0,40),title:e.title||''}))};})()`);
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally{await p.close();}