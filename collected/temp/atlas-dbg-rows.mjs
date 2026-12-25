import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
try{
 for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
 console.log('inputs', await p.evalv(`[...document.querySelectorAll('input')].map(i=>i.placeholder)`));
 await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'2D Pad'); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); await sleep(800);
 console.log('rows', JSON.stringify(await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; return {root:root.className, rows:[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate')) .map(b=>b.innerText.slice(0,120))};})()`),null,2));
}finally{await p.close();}
