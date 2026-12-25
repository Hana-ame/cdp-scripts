import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
const out={};
try{
 for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
 await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'联合检验'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(700);
 out.rows=await p.evalv(`(()=>[...document.querySelectorAll('div.fixed button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')).map(b=>b.innerText.replace(/\\n/g,'|').slice(0,120)))()`);
 await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const row=rows.find(b=>b.innerText.includes('联合检验'))||rows[0]; if(row)row.click();})()`); await sleep(2500);
 await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="关闭编辑面板"]'); if(b)b.click();})()`); await sleep(400);
 const read=async()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-render-probe"]'); return n?n.innerText:null;})()`);
 const btn=async()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-render-probe"]'); if(!n)return null; const b=[...n.querySelectorAll('button')].find(b=>/开始定时|暂停定时/.test((b.innerText||'').trim())); if(!b)return null; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const t=document.elementFromPoint(x,y); return {x,y,topOk:!!t&&(t===b||b.contains(t)),text:b.innerText.trim()};})()`);
 out.before=await read(); out.btnBefore=await btn();
 if(out.btnBefore && out.btnBefore.topOk){ await p.clickAt(out.btnBefore.x,out.btnBefore.y); await sleep(1300); }
 out.afterClick=await read(); out.btnAfter=await btn(); out.errors=p.errors; out.bad=p.bad;
 console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }
