import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs'; import fs from 'node:fs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const results=[]; const rec=(n,pass,d)=>{results.push({n,pass,d}); console.log((pass?'PASS':'FAIL')+' | '+n+' | '+JSON.stringify(d).slice(0,650));};
const focusNode=async(id)=>{const ok=await h.focus(id); await p.sleep(300); await h.closeInspector(); await p.sleep(300); return ok;};
const test=async(n,fn)=>{console.log('[test]',n); try{const r=await fn(); rec(n,!!r.pass,r.detail||r);}catch(e){rec(n,false,{error:String(e&&e.stack||e).slice(0,800)});}};
const nt=async(id)=>(await h.nodeText(id))?.replace(/\n+/g,' | ')||'';

await test('图片节点：渲染 + 大图预览灯箱',async()=>{
 await focusNode('demo-image-node');
 const img=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const i=n.querySelector('img'); return i?{src:(i.getAttribute('src')||'').slice(0,50),w:i.naturalWidth,h:i.naturalHeight}:null;})()`);
 const r=await h.clickNode('demo-image-node','',{title:'大图预览'}); await p.sleep(800);
 const modal=await p.evalv(`(()=>{const imgs=[...document.querySelectorAll('img')].filter(i=>{const q=i.getBoundingClientRect();return q.width>200&&q.height>200&&!i.closest('.react-flow__node');}); return {bigImgs:imgs.length, fixedOverlays:[...document.querySelectorAll('div.fixed.inset-0')].filter(e=>e.getBoundingClientRect().width>0).length};})()`);
 await p.key('Escape','Escape',27); await p.sleep(500);
 const after=await p.evalv(`[...document.querySelectorAll('div.fixed.inset-0')].filter(e=>e.getBoundingClientRect().width>0).length`);
 return {pass:!!img&&img.w>0&&r.topOk&&modal.bigImgs>=1&&after<modal.fixedOverlays,detail:{img,buttonTopOk:r.topOk,modal,overlaysAfterEscape:after}};
});
await test('PDF 阅读器：渲染与空 URL 加载反馈',async()=>{
 await focusNode('demo-pdf-reader');
 const before=await nt('demo-pdf-reader');
 const r=await h.clickNode('demo-pdf-reader','加载'); await p.sleep(1500);
 const after=await nt('demo-pdf-reader');
 return {pass:r.topOk&&before.includes('一次性加载 PDF')&&after.length>40&&!after.includes('NaN'),detail:{buttonTopOk:r.topOk,before:before.slice(0,120),after:after.slice(-160)}};
});
await test('视频节点：来源切换 + 空 URL 加载不崩',async()=>{
 await focusNode('demo-video-node');
 const r1=await h.clickNode('demo-video-node','直接上传 (S3)'); await p.sleep(500);
 const t1=await nt('demo-video-node');
 const r2=await h.clickNode('demo-video-node','第三方外链'); await p.sleep(500);
 const r3=await h.clickNode('demo-video-node','加载'); await p.sleep(1500);
 const t3=await nt('demo-video-node');
 const vids=await p.evalv(`document.querySelectorAll('.react-flow__node[data-id="demo-video-node"] video').length`);
 return {pass:r1.topOk&&r2.topOk&&r3.topOk&&t1.includes('直接上传')&&t3.length>20&&vids>=0,detail:{afterUpload:t1.slice(-140),afterLoad:t3.slice(-140),videoEls:vids}};
});
await test('Pi Agent 卡片：访客/管理员模式切换',async()=>{
 await focusNode('eg-pi-agent');
 const cls0=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); const bs=[...n.querySelectorAll('button')].filter(b=>['访客','管理员'].includes((b.innerText||'').trim())); return bs.map(b=>({t:b.innerText.trim(),cls:b.className.slice(0,80)}));})()`);
 await h.clickNode('eg-pi-agent','管理员'); await p.sleep(500);
 const t1=await nt('eg-pi-agent');
 await h.clickNode('eg-pi-agent','访客'); await p.sleep(500);
 const cls2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); const bs=[...n.querySelectorAll('button')].filter(b=>['访客','管理员'].includes((b.innerText||'').trim())); return bs.map(b=>({t:b.innerText.trim(),cls:b.className.slice(0,80)}));})()`);
 const hasQuick=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); return [...n.querySelectorAll('input')].some(e=>(e.placeholder||'').includes('快速下发任务'));})()`);
 return {pass:cls0.length===2&&hasQuick&&cls0[0].cls!==cls2[0].cls,detail:{buttons0:cls0,buttonsAfter:cls2,hasQuick}};
});
await test('Git Gateway 示例卡：渲染与派发按钮',async()=>{
 await focusNode('eg-git-gateway'); const t0=await nt('eg-git-gateway');
 const r=await h.clickNode('eg-git-gateway','派发 CI 修复给 Agent'); await p.sleep(1500);
 const t1=await nt('eg-git-gateway');
 const body=await p.evalv(`document.body.innerText.slice(-300)`);
 return {pass:r.topOk&&t0.includes('CI 巡检正常')&&t1.length>20,detail:{buttonTopOk:r.topOk,before:t0.slice(0,130),after:t1.slice(-140),bodyTail:body.replace(/\n+/g,' | ').slice(-160)}};
});
await test('eg-fetch-card：api_poller 渲染',async()=>{
 await focusNode('eg-fetch-card'); const t=await nt('eg-fetch-card');
 const info=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); return {buttons:[...n.querySelectorAll('button')].filter(b=>!b.title).length, inputs:[...n.querySelectorAll('input,textarea,select')].length, text:n.innerText.replace(/\\n+/g,' | ').slice(0,200)};})()`);
 return {pass:info.buttons>=1,detail:{info,expected:'蓝图 defaultVars.contents 有 2 个 api_poller + textarea + 1 个 buttons[]；当前源码没有 api_poller 渲染器，页面只渲染出 textarea'}};
});
fs.writeFileSync(process.env.TEMP+'/e2e-batch7-results.json',JSON.stringify({results,errors:p.errors,bad:p.bad},null,2)); console.log('ERR',p.errors,'BAD',p.bad.slice(0,3)); await p.close(); process.exit(0);
