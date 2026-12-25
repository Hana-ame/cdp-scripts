import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await h.focus('textarea + onChange'); await sleep(400); await h.closeInspector(); await sleep(400);
  console.log('probe', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const nr=n.getBoundingClientRect(); const els=[...n.querySelectorAll('textarea,button')].filter(b=>(b.innerText||'').includes('broadcast')||b.tagName==='TEXTAREA'); return {node:nr.toJSON(), z:getComputedStyle(n).zIndex, items:els.map(e=>{const r=e.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const t=document.elementFromPoint(x,y); return {tag:e.tagName,text:(e.innerText||'').slice(0,30),rect:r.toJSON(), top:t?t.tagName+'.'+String(t.className).slice(0,80):null, topTxt:(t?.innerText||'').slice(0,40)};})};})()`),null,2));
  // directly test clicking textarea via JS focus then insertText
  await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n.querySelector('textarea'); e.focus();})()`);
  await p.typeText('XYZ'); await sleep(800);
  console.log('afterJsFocusType', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n.querySelector('textarea'); return {value:e.value, active:document.activeElement===e, text:n.innerText.slice(-250)};})()`)));
  // click broadcast via JS click to test handler
  await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('broadcast 广播')); b.click();})()`);
  await sleep(1200);
  console.log('afterJsBroadcast', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return {text:n.innerText.slice(-350)};})()`)));
  console.log('errors', JSON.stringify(p.errors));
}finally{await p.close();}
