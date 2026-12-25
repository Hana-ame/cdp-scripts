import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs'; import fs from 'node:fs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const results=[]; const rec=(n,pass,d)=>{results.push({n,pass,d}); console.log((pass?'PASS':'FAIL')+' | '+n+' | '+JSON.stringify(d).slice(0,650));};
const focusNode=async(id)=>{const ok=await h.focus(id); await p.sleep(300); await h.closeInspector(); await p.sleep(300); return ok;};
const nt=async(id)=>(await h.nodeText(id))?.replace(/\n+/g,' | ')||'';
const test=async(n,fn)=>{console.log('[test]',n); try{const r=await fn(); rec(n,!!r.pass,r.detail||r);}catch(e){rec(n,false,{error:String(e&&e.stack||e).slice(0,800)});}};
await test('eg-all-in-one 页签切换与按钮 +1（自动滚动）',async()=>{
 await focusNode('eg-all-in-one'); const t0=await nt('eg-all-in-one');
 const clicks={};
 for(const [q,label] of [['脚本 API','脚本 API'],['联动/边','联动/边'],['正文/MCP','正文/MCP'],['UI 块','UI 块']]){
  const r=await h.clickNode('eg-all-in-one',label); clicks[label]={topOk:r.topOk,top:r.top}; await p.sleep(6000);
 }
 const t4=await nt('eg-all-in-one');
 const inc=await h.clickNode('eg-all-in-one','测试 +1 (0)'); await p.sleep(6500); const t5=await nt('eg-all-in-one');
 return {pass:clicks['脚本 API'].topOk&&t4.includes('1) 文本 / 按钮 / 输入框')&&/测试 \+1 \(1\)/.test(t5),detail:{clicks,afterTabs:t4.slice(0,110),afterInc:t5.match(/测试 \+1 \(\d+\)/)?.[0],status:t5.match(/已切换速查页签[^|]*/)?.[0],rawInc:t5.slice(-180)}};
});
await test('eg-all-in-one 输入回车 onSubmit',async()=>{
 await focusNode('eg-all-in-one');
 const before=await nt('eg-all-in-one');
 const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('试一下 onSubmit')); if(!e)return null; e.scrollIntoView({block:'center'}); const q=e.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2,ph:e.placeholder};})()`);
 let after='',typed=false;
 if(r){await p.clickAt(r.x,r.y); await p.typeText('hello-atlas'); await p.sleep(400); await p.key('Enter','Enter',13); await p.sleep(6000); after=await nt('eg-all-in-one'); typed=true;}
 return {pass:after.includes('onSubmit("egInput") 收到：hello-atlas'),detail:{field:r,typed,before:before.slice(-160),after:after.slice(-220)}};
});
await test('eg-reactive-onchange：滑块 onChange + 拒绝连线按钮 + broadcast（自动滚动）',async()=>{
 await focusNode('eg-reactive-onchange'); const t0=await nt('eg-reactive-onchange');
 await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n.querySelectorAll('input[type=range]')[0]; e.scrollIntoView({block:'center'}); e.focus();})()`); await p.key('End','End',35); await p.sleep(6000);
 const t1=await nt('eg-reactive-onchange'); const vals=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]');return [...n.querySelectorAll('input[type=range]')].map(e=>e.value);})()`);
 const btn1=await h.clickNode('eg-reactive-onchange','切为拒接连线'); await p.sleep(6000); const t2=await nt('eg-reactive-onchange');
 const btn2=await h.clickNode('eg-reactive-onchange','broadcast 广播'); await p.sleep(6000); const t3=await nt('eg-reactive-onchange');
 return {pass:t0.includes('A + B = 20')&&t1.includes('A + B = 58')&&t2.includes('拒绝新入线')&&t3.includes('broadcast("ping") 已广播'),detail:{sliderValues:vals,afterSlider:t1.match(/自动派生结果[^|]*/)?.[0],btn1:{topOk:btn1.topOk,top:btn1.top},afterToggle:t2.slice(-160),btn2:{topOk:btn2.topOk,top:btn2.top},afterBroadcast:t3.slice(-160)}};
});
fs.writeFileSync(process.env.TEMP+'/e2e-batch4b-results.json',JSON.stringify({results,errors:p.errors,bad:p.bad},null,2)); console.log('ERR',p.errors,'BAD',p.bad.slice(0,3)); await p.close(); process.exit(0);
