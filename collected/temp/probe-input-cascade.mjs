import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p);
async function focusNode(q){
  for(let a=0;a<3;a++){
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
    const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(q)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(650);
    const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>((b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim()===${JSON.stringify(q)})); if(!hit)return false; hit.click(); return true;})()`); if(!clicked) continue; await sleep(2600); return true;
  }
  throw new Error('focus failed '+q);
}
const fnReqs=[];
p.ws.addEventListener('message', ev=>{
  let m; try{ m=JSON.parse(ev.data); }catch{ return; }
  if(m.method==='Network.requestWillBeSent' && m.params?.request?.method==='POST' && m.params.request.url.includes('/fn/atlas-canvas/')){
    let nodeId=null,varsInput=null; try{ const j=JSON.parse(m.params.request.postData||'{}'); nodeId=j.nodeId||null; varsInput=j.vars?.input??null; }catch{}
    fnReqs.push({url:m.params.request.url.split('/').slice(-2).join('/'),nodeId,varsInput,ts:Date.now()});
  }
});
async function focusInput(nodeId,placeholder){
  const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${nodeId}"]'); if(!n)return null; const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes(${JSON.stringify(placeholder)})); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,val:e.value};})()`);
  if(!r) throw new Error('input not found '+nodeId);
  await p.clickAt(r.x,r.y); await sleep(120);
  return r;
}
const readInput = (nodeId)=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${nodeId}"]'); const e=n?[...n.querySelectorAll('input')][0]:null; return e?e.value:null;})()`);
const out={};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  out.asset=await p.evalv(`performance.getEntriesByType('resource').filter(x=>x.name.includes('/assets/index-')).map(x=>x.name.split('/').pop())`);
  out.hasMockBanner=await p.evalv(`document.body.innerText.includes('静态演示模式')`);
  // A. input enter no-script node
  await focusNode('联合检验 · 输入回车探针'); await h.closeInspector(); await sleep(500);
  await focusInput('joint-input-probe','输入测试');
  fnReqs.length=0; await p.typeText('alpha'); await sleep(1500);
  out.afterType={input:await readInput('joint-input-probe'),count:fnReqs.length,reqs:[...fnReqs]};
  fnReqs.length=0; await p.key('Enter','Enter',0); await sleep(1500);
  out.afterEnter={input:await readInput('joint-input-probe'),count:fnReqs.length,reqs:[...fnReqs]};
  // B. own autoRun + downstream autoRun cascade
  await focusNode('联合检验 · 自级联源'); await h.closeInspector(); await sleep(500);
  await focusInput('joint-own-probe','输入测试');
  fnReqs.length=0; await p.typeText('gamma'); await sleep(1800);
  out.afterCascade={input:await readInput('joint-own-probe'),count:fnReqs.length,reqs:[...fnReqs],own:fnReqs.filter(r=>r.nodeId==='joint-own-probe').length,down:fnReqs.filter(r=>r.nodeId==='joint-downstream-probe').length};
  out.errors=p.errors; out.bad=p.bad.slice(0,8);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad.slice(0,8); console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }
