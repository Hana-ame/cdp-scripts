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
  throw new Error('focus failed');
}
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await focusExact('④ vars 驱动形态演示'); await h.closeInspector(); await sleep(600);
  await h.clickNode('demo-var-morph','切 type/色'); await sleep(900);
  await h.clickNode('demo-var-morph','切 type/色'); await sleep(900);
  await h.clickNode('demo-var-morph','pos.x +80'); await sleep(900);
  await p.evalv(`(()=>{const orig=window.fetch.bind(window); window.__cap=[]; window.fetch=async(...args)=>{const resp=await orig(...args); const url=String(args[0]); if(url.includes('/fn/atlas-canvas/u_') && !url.endsWith('.js')){ try{const clone=resp.clone(); const reqBody=typeof args[1]?.body==='string'?JSON.parse(args[1].body):null; const data=await clone.json(); window.__cap.push({url, trigger:reqBody?.trigger, inputKeys:Object.keys(reqBody?.initialVars||{}), inputTitle:reqBody?.initialVars?.title, inputPos:reqBody?.initialVars?.pos, outKeys:Object.keys(data?.updatedVars||{}), outTitle:data?.updatedVars?.title, outPos:data?.updatedVars?.pos, outType:data?.updatedVars?.type, outColor:data?.updatedVars?.color, logs:data?.logs}); }catch(e){window.__cap.push({err:String(e)});} } return resp; };})()`);
  await h.clickNode('demo-var-morph','重置'); await sleep(1200);
  console.log('CAP', JSON.stringify(await p.evalv('window.__cap'), null, 2));
  console.log('AFTER', JSON.stringify(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const r=n.getBoundingClientRect(); return {text:n.innerText, x:r.x};})()`),null,2));
}catch(e){console.error(e.stack||e);}finally{await p.close();}
