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
const smokeReqs=[];
p.ws.addEventListener('message', ev=>{
  let m; try{ m=JSON.parse(ev.data); }catch{ return; }
  if(m.method==='Network.requestWillBeSent' && m.params?.request?.method==='POST' && m.params.request.url.includes('/fn/atlas-canvas/smoke')){
    let j=null; try{ j=JSON.parse(m.params.request.postData||'{}'); }catch{}
    smokeReqs.push({nodeId:j?.nodeId, varsResult:j?.vars?.resultText, selfResult:j?.selfEntity?.vars?.resultText, trigger:j?.trigger});
  }
});
const out={};
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  out.asset=await p.evalv(`performance.getEntriesByType('resource').filter(x=>x.name.includes('/assets/index-')).map(x=>x.name.split('/').pop())`);
  out.hasMockBanner=await p.evalv(`document.body.innerText.includes('静态演示模式')`);
  await focusNode('联合检验 · submit语义源'); await h.closeInspector(); await sleep(400);
  const inp=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-submit-src"]'); const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('输入并回车提交')); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(!inp) throw new Error('input missing');
  await p.clickAt(inp.x,inp.y); await sleep(150);
  await p.typeText('hello'); await sleep(800);
  out.inputValue=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-submit-src"]'); const e=n?.querySelector('input'); return e?e.value:null;})()`);
  smokeReqs.length=0; await p.key('Enter','Enter',0); await sleep(1600);
  out.afterSubmit={count:smokeReqs.length, reqs:smokeReqs};
  out.errors=p.errors; out.bad=p.bad.slice(0,6);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad.slice(0,6); console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }
