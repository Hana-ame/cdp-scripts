import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-joint2-20261225', { wait: 6500, isolated: true });
const out={};
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;} } })()`); await sleep(120); };
const focusNode=async(query)=>{ for(let a=0;a<3;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(420); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(550); const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); const hit=rows.find(b=>{const t=(b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim(); return t.includes(${JSON.stringify(query)});}); if(!hit)return false; hit.click(); return true;})()`); if(!clicked) continue; await sleep(2400); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(250); return true;} throw new Error('focus failed '+query); };
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickIn=async(id,label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),text:b.innerText.trim()};})()`); if(!r||r.missing) return r; if(!r.topOk) return {...r,notClickable:true}; await p.clickAt(r.x,r.y); await sleep(350); return r; };
try{
 for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=5`)) break; await sleep(1000); }
 // Flow checklist + aggregator
 await focusNode('① 上游数据源：任务清单');
 const cbr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); const el=[...n.querySelectorAll('[role=checkbox]')].find(e=>e.innerText.includes('勾选任意')); if(!el)return null; const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,checked:el.getAttribute('aria-checked')};})()`);
 await p.clickAt(cbr.x,cbr.y); await sleep(900);
 out.checklistAfterClick=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-flow-checklist"]'); return {text:n.innerText, checked:[...n.querySelectorAll('[role=checkbox]')].map(e=>e.getAttribute('aria-checked'))};})()`);
 await focusNode('③ 下游消费者：连线数据汇总'); out.aggregatorAfterChecklist=await text('demo-flow-aggregator');
 // Flow source
 await focusNode('② 上游数据源：数值发生器'); out.sourceBefore=await text('demo-flow-source');
 await clickIn('demo-flow-source','+10'); await sleep(700); await clickIn('demo-flow-source','+10'); await sleep(1100);
 out.sourceAfterPlus20=await text('demo-flow-source');
 out.sourcePushClick=await clickIn('demo-flow-source','沿连线推送事件'); await sleep(1600); out.sourceAfterPush=await text('demo-flow-source');
 await focusNode('③ 下游消费者：连线数据汇总'); out.aggregatorAfterSource=await text('demo-flow-aggregator');
 // slider
 await focusNode('⑧ 拖动条控件示例'); out.sliderBefore=await text('demo-slider-node');
 const sr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]'); const e=n.querySelectorAll('input[type=range]')[0]; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};})()`);
 await p.clickAt(sr.x,sr.y); await p.key('End','End'); await sleep(800); out.sliderAfterEnd=await text('demo-slider-node');
 // pad2d
 await focusNode('⑨ 2D Pad 拖动板示例');
 const padInfo=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]'); const pad=[...n.querySelectorAll('div')].find(d=>typeof d.className==='string'&&d.className.includes('cursor-crosshair')&&d.className.includes('rounded-xl')); const r=pad.getBoundingClientRect(); return {rect:r.toJSON(),text:n.innerText};})()`);
 const R=padInfo.rect; await p.drag(R.x+R.width*0.625,R.y+R.height*0.575,R.x+R.width*0.2,R.y+R.height*0.2,18); await sleep(800);
 out.padBefore=padInfo.text; out.padAfter=await text('demo-pad2d-node');
 await focusNode('⑪ 交互控件下游实时监视器'); out.monitorAfterSliderPad=await text('demo-controls-monitor');
 // image button
 await focusNode('⑩ 四态图片按钮示例');
 const ib=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-button-node"]'); const img=[...n.querySelectorAll('img')].find(i=>i.className.includes('object-contain')); const r=img.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,text:n.innerText};})()`);
 out.imageButtonBefore=ib.text; await p.clickAt(ib.x,ib.y); await sleep(900); out.imageButtonAfter=await text('demo-image-button-node');
 await focusNode('⑪ 交互控件下游实时监视器'); out.monitorAfterImageBtn=await text('demo-controls-monitor');
 // semantic chain
 await focusNode('语义信号源 (出口1)'); out.semSource0=await text('sem-source');
 out.semIncClick=await clickIn('sem-source','出口1 +1'); await sleep(1300); out.semSource1=await text('sem-source');
 await focusNode('1→N 分发器 (Fan-Out)'); out.semFanout=await text('sem-fanout');
 await focusNode('N→1 汇聚器 (Fan-In)'); out.semFaninSum=await text('sem-fanin');
 out.semAvgClick=await clickIn('sem-fanin','均值'); await sleep(800); out.semFaninAvg=await text('sem-fanin');
 out.semListClick=await clickIn('sem-fanin','拼接'); await sleep(800); out.semFaninList=await text('sem-fanin');
 // markdown buttons
 await focusNode('纯正文 Markdown + buttons'); out.markdownBefore=await text('eg-markdown-buttons'); out.markdownScriptClick=await clickIn('eg-markdown-buttons','script 按钮'); await sleep(900);
 out.markdownAfterScript=await text('eg-markdown-buttons');
 out.markdownHttpClick=await clickIn('eg-markdown-buttons','proxy_http GET 测试'); await sleep(2500);
 const req0=0; out.markdownStatus=(await p.evalv('document.body.innerText')).split('\n').filter(l=>/proxy_http|egClicks|Markdown\+Buttons|httpbin|错误|失败/i.test(l)).slice(-10);
 // git gateway
 await focusNode('Fetch 执行卡 · GitProxy');
 out.gitInitial=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-git-gateway"]'); const e=n.querySelector('textarea'); return {value:e?e.value:null,text:n.innerText};})()`);
 const reqStart=p.requests.length; out.gitClick=await clickIn('eg-git-gateway','执行 /fn'); await sleep(2600);
 out.gitAfter=await text('eg-git-gateway'); out.gitRequests=p.requests.slice(reqStart).filter(r=>String(r.url).includes('/fn')).map(r=>({status:r.status,url:String(r.url).replace('http://127.0.0.1:8787','')}));
 out.gitStatus=(await p.evalv('document.body.innerText')).split('\n').filter(l=>l.startsWith('返回：')).slice(-2);
 out.errors=p.errors; out.bad=p.bad.slice(0,10);
 console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR', e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally{ await p.close(); }
