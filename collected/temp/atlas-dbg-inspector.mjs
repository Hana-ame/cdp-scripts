import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
const h=attach(p);
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
  await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'e.g. Fetch 执行卡 · /fn 或 HTTP（/api/health）'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(800);
  await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const row=[...root.querySelectorAll('button')].find(b=>((b.querySelector('.truncate.text-xs.font-semibold')?.innerText)||'').trim()==='e.g. Fetch 执行卡 · /fn 或 HTTP（/api/health）'); row.click();})()`); await sleep(2500);
  await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="关闭编辑面板"]'); if(b)b.click();})()`); await sleep(300);
  await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); n.querySelector('textarea').scrollIntoView({block:'center'});})()`); await sleep(600);
  const tar=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const r=n.querySelector('textarea').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(tar.x,tar.y); await p.key('a','KeyA',2); await p.typeText('真值测试'); await sleep(1600);
  const hov=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const r=n.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+12};})()`);
  await p.mouse('mouseMoved',hov.x,hov.y,{button:'none'}); await sleep(250);
  const eb=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const b=[...n.querySelectorAll('button')].find(b=>b.title==='编辑属性 / 组件 / 端口 / 按钮'); const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(eb.x,eb.y); await sleep(1100);
  // dump panel tabs
  const tabs=await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="关闭编辑面板"]'); const root=b.closest('aside')||b.closest('div.fixed')||b.parentElement?.parentElement?.parentElement; return [...root.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean).slice(0,30);})()`);
  const advPos=await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="关闭编辑面板"]'); const root=b.closest('aside')||b.closest('div.fixed')||b.parentElement?.parentElement?.parentElement; const t=[...root.querySelectorAll('button')].find(b=>(b.innerText||'').trim().startsWith('高级')); if(!t)return null; const r=t.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,text:t.innerText.trim()};})()`);
  if(advPos){ await p.clickAt(advPos.x,advPos.y); await sleep(700); }
  const panelText=await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="关闭编辑面板"]'); const root=b.closest('aside')||b.closest('div.fixed')||b.parentElement?.parentElement?.parentElement; const t=root.innerText; const i=t.indexOf('运行日志'); return {tabs:[...root.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean).slice(0,30), runLogIndex:i, around:i>=0?t.slice(i,i+700):t.slice(-700)};})()`);
  console.log(JSON.stringify({tabs,advPos,panelText},null,2));
}catch(e){console.error(e.stack||e);}finally{await p.close();}
