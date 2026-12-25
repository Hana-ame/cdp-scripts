import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
const h=attach(p);
async function focusExact(q){
  for(let a=0;a<3;a++){
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
    const needle=JSON.stringify(q);
    await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${needle}); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(800);
    const ok=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>((b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim().includes(${needle}))); if(!hit)return false; hit.click(); return true;})()`);
    if(ok){ await sleep(2600); return; }
  }
  throw new Error('focus failed '+q);
}
const st=async(tag)=>console.log(tag, JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const r=n.getBoundingClientRect(); return {text:n.innerText, rect:{x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)}};})()`)));
const click=async(label)=>console.log('CLICK',label, JSON.stringify(await h.clickNode('demo-var-morph',label)));
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await focusExact('④ vars 驱动形态演示'); await h.closeInspector(); await sleep(600); await st('initial');
  await click('切 type/色'); await sleep(1200); await st('after cycle');
  await click('切 type/色'); await sleep(1200); await st('after cycle2');
  await click('重置'); await sleep(1500); await st('after reset');
  await click('pos.x +80'); await sleep(1500); await st('after nudge');
  await click('重置'); await sleep(1500); await st('after reset2');
  await click('放大宽高'); await sleep(1500); await st('after enlarge');
  await click('重置'); await sleep(1500); await st('after reset3');
  // dump all buttons
  console.log('BTNS', JSON.stringify(await p.evalv(`[...document.querySelector('.react-flow__node[data-id="demo-var-morph"]').querySelectorAll('button')].map(b=>({t:b.innerText.trim(),title:b.title,cls:b.className.slice(0,80)}))`)));
}catch(e){console.error(e.stack||e);}finally{await p.close();}
