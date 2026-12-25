import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs'; import fs from 'node:fs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const results=[]; const rec=(n,pass,d)=>{results.push({n,pass,d}); console.log((pass?'PASS':'FAIL')+' | '+n+' | '+JSON.stringify(d).slice(0,700));};
const focusNode=async(id)=>{const ok=await h.focus(id); await p.sleep(300); await h.closeInspector(); await p.sleep(300); return ok;};
const test=async(n,fn)=>{console.log('[test]',n); try{const r=await fn(); rec(n,!!r.pass,r.detail||r);}catch(e){rec(n,false,{error:String(e&&e.stack||e).slice(0,800)});}};
const nt=async(id)=>(await h.nodeText(id))?.replace(/\n+/g,' | ')||'';
const waitFor=async(fn,ms=8000)=>{const t=Date.now(); while(Date.now()-t<ms){const v=await fn(); if(v)return v; await p.sleep(300);} return null;};

await test('eg-all-in-one 四个页签切换 + 测试 +1',async()=>{
 await focusNode('eg-all-in-one');
 const out={};
 for(const label of ['脚本 API','联动/边','正文/MCP','UI 块']){
  await h.clickNode('eg-all-in-one',label);
  const ok=await waitFor(async()=>{const t=await nt('eg-all-in-one'); return t.includes('已切换速查页签：'+label)?t:null;},6000);
  out[label]={switched:!!ok,status:ok?('已切换速查页签：'+label):null,tail:(ok||await nt('eg-all-in-one')).slice(-100)};
 }
 await h.clickNode('eg-all-in-one','测试 +1 (0)');
 const inc=await waitFor(async()=>{const t=await nt('eg-all-in-one'); return t.includes('测试 +1 (1)')?t:null;},6000);
 out.inc1=inc?inc.match(/on\("egInc"\)[^|]*/)?.[0]:null;
 return {pass:['脚本 API','联动/边','正文/MCP','UI 块'].every(k=>out[k].switched)&&!!out.inc1,detail:out};
});
await test('eg-markdown-buttons 任务行勾选',async()=>{
 await focusNode('eg-markdown-buttons');
 const before=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]');return [...n.querySelectorAll('[role=checkbox]')].map(c=>c.getAttribute('aria-checked'));})()`);
 const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]');const c=[...n.querySelectorAll('[role=checkbox]')].find(c=>c.getAttribute('aria-checked')==='false'); if(!c)return null; c.scrollIntoView({block:'center'}); const q=c.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2};})()`);
 if(r){await p.sleep(500); const r2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]');const c=[...n.querySelectorAll('[role=checkbox]')].find(c=>c.getAttribute('aria-checked')==='false'); const q=c.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2};})()`); await p.clickAt(r2.x,r2.y);}
 await p.sleep(700);
 const after=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]');return [...n.querySelectorAll('[role=checkbox]')].map(c=>c.getAttribute('aria-checked'));})()`);
 const btnCount=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); return n.querySelectorAll('button').length;})()`);
 return {pass:before.filter(x=>x==='false').length>=1&&after.filter(x=>x==='true').length>before.filter(x=>x==='true').length,detail:{before,after,domButtonCount:btnCount,note:'蓝图 buttons[] 有 2 个，但卡片 DOM 内 button=0（当前 CardSurface 未渲染 entity.buttons）'}};
});
await test('eg-reactive-onchange：按钮 toggleWire / broadcast',async()=>{
 await focusNode('eg-reactive-onchange');
 const before=await nt('eg-reactive-onchange');
 const c1=await h.clickNode('eg-reactive-onchange','切为拒接连线');
 const s1=await waitFor(async()=>{const t=await nt('eg-reactive-onchange'); return t.includes('onValidateConnect 将拦截新连线')?t:null;},6000);
 const c2=await h.clickNode('eg-reactive-onchange','恢复允许连线');
 const s2=await waitFor(async()=>{const t=await nt('eg-reactive-onchange'); return t.includes('onValidateConnect 已切换为放行')?t:null;},6000);
 const c3=await h.clickNode('eg-reactive-onchange','broadcast 广播');
 const s3=await waitFor(async()=>{const t=await nt('eg-reactive-onchange'); return t.includes('broadcast("ping") 已广播')?t:null;},6000);
 return {pass:!!s1&&!!s2&&!!s3,detail:{before:before.slice(-170),c1:{topOk:c1.topOk},s1:s1?s1.slice(-160):null,c2:{topOk:c2.topOk},s2:s2?s2.slice(-160):null,c3:{topOk:c3.topOk},s3:s3?s3.slice(-180):null}};
});
fs.writeFileSync(process.env.TEMP+'/e2e-batch5-results.json',JSON.stringify({results,errors:p.errors,bad:p.bad},null,2)); console.log('ERR',p.errors,'BAD',p.bad.slice(0,3)); await p.close(); process.exit(0);
