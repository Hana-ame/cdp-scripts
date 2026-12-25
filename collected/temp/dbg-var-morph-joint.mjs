import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
const h=attach(p);
const out={};
try{
 for(let i=0;i<20;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
 await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'vars 驱动形态演示'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(700);
 out.found=await p.evalv(`(()=>{const rows=[...document.querySelectorAll('div.fixed button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); return rows.map(b=>b.innerText.replace(/\\n/g,'|').slice(0,120));})()`);
 await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const row=rows.find(b=>b.innerText.includes('vars 驱动形态演示')); row.click();})()`); await sleep(2500);
 out.closed=await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="关闭编辑面板"]'); if(b){b.click();return true}return false})()`); await sleep(500);
 const vm=async()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const r=n.getBoundingClientRect(); return {text:n.innerText,rect:{x:r.x,y:r.y,w:r.width,h:r.height}};})()`);
 out.before=await vm();
 out.btnInfo=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='放大宽高'); if(!b)return {none:true,buttons:[...n.querySelectorAll('button')].map(x=>x.innerText)}; const r=b.getBoundingClientRect(); const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,topOk:top===b||b.contains(top),top:top?.tagName+'.'+String(top?.className).slice(0,50),disabled:b.disabled,pointer:getComputedStyle(b).pointerEvents};})()`);
 const reqBefore=p.requests.length;
 await p.clickAt(out.btnInfo.x,out.btnInfo.y); await sleep(1500);
 out.afterMouse=await vm();
 out.reqs1=p.requests.slice(reqBefore).map(r=>({status:r.status,url:String(r.url).replace('http://127.0.0.1:8787','')}));
 out.varsAfterMouse=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); return {html:n.innerHTML.slice(0,500),title:n.innerText};})()`);
 await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='放大宽高'); if(b)b.click();})()`); await sleep(1500);
 out.afterDomClick=await vm();
 out.errors=p.errors; out.bad=p.bad;
 console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }
