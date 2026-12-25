import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs'; import fs from 'node:fs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const results=[]; const rec=(n,pass,d)=>{results.push({n,pass,d}); console.log((pass?'PASS':'FAIL')+' | '+n+' | '+JSON.stringify(d).slice(0,700));};
const focusNode=async(id)=>{console.log('[focus]',id); const ok=await h.focus(id); await p.sleep(300); await h.closeInspector(); await p.sleep(300); return ok;};
const test=async(n,fn)=>{console.log('[test]',n); try{const r=await fn(); rec(n,!!r.pass,r.detail||r);}catch(e){rec(n,false,{error:String(e&&e.stack||e).slice(0,800)});}};
const nt=async(id)=>(await h.nodeText(id))?.replace(/\n+/g,' | ')||'';
const readOverlay=async()=>p.evalv(`(async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('atlas-hybrid-canvas-db',2);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}); return await new Promise(res=>{const q=db.transaction('kv','readonly').objectStore('kv').get('atlas-hybrid-local-overlay-v1:room:atlas-e2e-20261225');q.onsuccess=()=>res(q.result||{});q.onerror=()=>res({});});})()`);

await test('eg-all-in-one 页签切换（UI块/脚本API/联动边/正文MCP）与按钮 +1',async()=>{
 await focusNode('eg-all-in-one'); const t0=await nt('eg-all-in-one');
 await h.clickNode('eg-all-in-one','脚本 API'); await p.sleep(2000); const t1=await nt('eg-all-in-one');
 await h.clickNode('eg-all-in-one','联动/边'); await p.sleep(1500); const t2=await nt('eg-all-in-one');
 await h.clickNode('eg-all-in-one','正文/MCP'); await p.sleep(1500); const t3=await nt('eg-all-in-one');
 await h.clickNode('eg-all-in-one','UI 块'); await p.sleep(1500); const t4=await nt('eg-all-in-one');
 const inc=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('测试 +1')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,text:b.innerText};})()`);
 if(inc){await p.clickAt(inc.x,inc.y); await p.sleep(6000);}
 const t5=await nt('eg-all-in-one');
 const pass=t0.includes('1) 文本 / 按钮 / 输入框')&&t1.includes('脚本 API')&&t2.includes('联动/边')&&t3.includes('正文/MCP')&&t4.includes('1) 文本 / 按钮 / 输入框')&&/测试 \+1 \(1\)/.test(t5);
 return {pass,detail:{tab0:t0.slice(0,90),tabScript:t1.slice(0,80),tabGraph:t2.slice(0,80),tabAgent:t3.slice(0,80),backUi:t4.slice(0,70),afterInc:t5.match(/测试 \+1 \(\d+\)/)?.[0],status:t5.match(/on\("egInc"\)[^|]+/)?.[0]?.slice(0,120)}};
});
await test('eg-all-in-one 输入框回车 onSubmit("egInput")',async()=>{
 await focusNode('eg-all-in-one'); const t0=await nt('eg-all-in-one');
 const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('试一下 onSubmit')); if(!e)return null; const q=e.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2};})()`);
 let typed=false,status='';
 if(r){await p.clickAt(r.x,r.y); await p.typeText('hello-atlas'); await p.sleep(300); await p.key('Enter','Enter',13); await p.sleep(5000); typed=true; const txt=await nt('eg-all-in-one'); status=txt.match(/onSubmit[^|]*/)?.[0]||txt.match(/就绪[^|]*/)?.[0]||txt.slice(-120);}
 return {pass:/onSubmit\("egInput"\) 收到：hello-atlas/.test(status||''),detail:{typed,status,nodeLen:(await nt('eg-all-in-one')).length}};
});
await test('eg-markdown-buttons：任务行勾选 + script 按钮(+1/改区色)',async()=>{
 await focusNode('eg-markdown-buttons'); const t0=await nt('eg-markdown-buttons');
 const cb=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); const cs=[...n.querySelectorAll('[role=checkbox]')]; return cs.map(c=>({checked:c.getAttribute('aria-checked'),text:c.innerText.replace(/\\n+/g,' ').slice(0,50)}));})()`);
 const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); const c=[...n.querySelectorAll('[role=checkbox]')].find(c=>c.getAttribute('aria-checked')==='false'); if(!c)return null; const q=c.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2};})()`);
 if(r){await p.clickAt(r.x,r.y); await p.sleep(1500);}
 const cb2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); return [...n.querySelectorAll('[role=checkbox]')].map(c=>c.getAttribute('aria-checked'));})()`);
 const btns=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); return [...n.querySelectorAll('button')].filter(b=>{const q=b.getBoundingClientRect();return q.width>0&&!b.title;}).map(b=>(b.innerText||'').trim().slice(0,40));})()`);
 const sb=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]');const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('script 按钮')); if(!b)return null; const q=b.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2};})()`);
 if(sb){await p.clickAt(sb.x,sb.y); await p.sleep(6500);}
 const ov=await readOverlay(); const rv=ov.runtimeVars?.['eg-markdown-buttons']||{}; const ann=ov.annotationOverrides?.['ann-zone-examples']||{};
 return {pass:cb.length>=2&&cb2.includes('true')&&rv.egClicks===1&&!!rv.lastClick&&rv.lastClick!=='-'&&ann.bgColor==='#FEF3C7',detail:{checkboxesBefore:cb,afterChecked:cb2,buttons:btns,runtimeVars:{egClicks:rv.egClicks,lastClick:rv.lastClick},annotation:ann}};
});
await test('eg-reactive-onchange：滑块 A/B 触发 onChange、按钮切换连线校验、broadcast',async()=>{
 await focusNode('eg-reactive-onchange'); const t0=await nt('eg-reactive-onchange');
 const sliders=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>{const r=e.getBoundingClientRect();return {aria:e.getAttribute('aria-label'),val:e.value,x:r.x+r.width/2,y:r.y+r.height/2};});})()`);
 // keyboard End on slider A
 await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n.querySelectorAll('input[type=range]')[0]; e.focus();})()`); await p.key('End','End',35); await p.sleep(3500);
 const t1=await nt('eg-reactive-onchange'); const vals1=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>e.value);})()`);
 await h.clickNode('eg-reactive-onchange','切为拒接连线'); await p.sleep(3500); const t2=await nt('eg-reactive-onchange');
 await h.clickNode('eg-reactive-onchange','broadcast 广播'); await p.sleep(5000); const t3=await nt('eg-reactive-onchange');
 const pass=t0.includes('A + B = 20')&&t1.includes('A + B = 58')&&t2.includes('拒绝新入线')&&t3.includes('broadcast("ping") 已广播');
 return {pass,detail:{sliders,initial:t0.match(/自动派生结果[^|]*/)?.[0],afterSliderEnd:t1.match(/自动派生结果[^|]*/)?.[0],sliderValues:vals1,afterToggle:t2.match(/[^|]*连线[^|]*/)?.[0]||t2.slice(-120),afterBroadcast:t3.match(/broadcast[^|]*/)?.[0]||t3.slice(-120)}};
});
fs.writeFileSync(process.env.TEMP+'/e2e-batch4-results.json',JSON.stringify({results,errors:p.errors,bad:p.bad},null,2));
console.log('ERR',p.errors,'BAD',p.bad.slice(0,5)); await p.close(); process.exit(0);
