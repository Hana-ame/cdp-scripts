import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
const h=attach(p);
async function focusNode(q,{exact=true}={}){
  for(let a=0;a<3;a++){
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
    const needle=JSON.stringify(q);
    await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${needle}); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(800);
    const cmp=exact?`t===${needle}`:`t.includes(${needle})`;
    const ok=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>{const t=(b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim(); return ${cmp};}); if(!hit)return false; hit.click(); return true;})()`);
    if(ok){ await sleep(2400); return true; }
  }
  throw new Error('focus failed '+q);
}
const closeInsp=async()=>{ const did=await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="关闭编辑面板"]'); if(!b)return false; b.click(); return true;})()`); await sleep(400); return did; };
const openInspEdit=async(id)=>{
  const hov=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); const r=n.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+12};})()`);
  await p.mouse('mouseMoved',hov.x,hov.y,{button:'none'}); await sleep(250);
  const b=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); const b=[...n.querySelectorAll('button')].find(b=>b.title==='编辑属性 / 组件 / 端口 / 按钮'); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(!b) return {clicked:false};
  await p.clickAt(b.x,b.y); await sleep(1000);
  return {clicked:true};
};
const out={};
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  // slider
  await focusNode('e.g. 全能控件用法百科（点页签切换）'); await closeInsp(); await sleep(400);
  await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); s.scrollIntoView({block:'center'});})()`); await sleep(700);
  const slr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); const r=s.getBoundingClientRect(); return {x:r.x+r.width*0.85,y:r.y+r.height/2};})()`);
  await p.clickAt(slr.x,slr.y); await sleep(700);
  const slAfter=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); return {val:s.value,text:n.innerText.slice(-170)};})()`);
  await p.key('ArrowLeft','ArrowLeft'); await sleep(600);
  const slLeft=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); return {val:s.value,text:n.innerText.slice(-170)};})()`);
  out.slider={afterClick:slAfter,afterLeft:slLeft};

  // inspector open/close + fetch autoRun log real value
  await focusNode('e.g. Fetch 执行卡 · /fn 或 HTTP（/api/health）'); await closeInsp(); await sleep(500);
  await p.evalv(`(()=>{const orig=window.fetch.bind(window); window.__cap=[]; window.fetch=async(...args)=>{const resp=await orig(...args); if(String(args[0]).includes('/fn/atlas-canvas/smoke')) { let body=null; try{body=await resp.clone().json()}catch{} window.__cap.push({status:resp.status, hasResult:body&&body.result!==undefined}); } return resp;};})()`);
  await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); n.querySelector('textarea').scrollIntoView({block:'center'});})()`); await sleep(600);
  const tar=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const r=n.querySelector('textarea').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(tar.x,tar.y); await p.key('a','KeyA',2); await p.typeText('真值测试'); await sleep(1800);
  const bodyLines=await p.evalv(`document.body.innerText.split('\\n').filter(l=>l.includes('返回：')||l.includes('变更：')).slice(-8)`);
  const cap=await p.evalv('window.__cap');
  const edit=await openInspEdit('eg-fetch-card');
  const insp=await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="关闭编辑面板"]'); if(!b)return {open:false}; const t=document.body.innerText; const i=t.indexOf('运行日志'); return {open:true, hasRunLog:i>=0, around:i>=0?t.slice(i, i+600):t.slice(-600)};})()`);
  const closed=await closeInsp();
  const inspGone=await p.evalv(`!document.querySelector('button[aria-label="关闭编辑面板"]')`);
  out.fetch={cap,bodyLines,edit,insp,closed:closed&&inspGone};
  out.markdown=null;
  out.errors=p.errors; out.bad=p.bad;
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad; console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }
