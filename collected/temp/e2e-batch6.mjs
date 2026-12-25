import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs'; import fs from 'node:fs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const results=[]; const rec=(n,pass,d)=>{results.push({n,pass,d}); console.log((pass?'PASS':'FAIL')+' | '+n+' | '+JSON.stringify(d).slice(0,650));};
const test=async(n,fn)=>{console.log('[test]',n); try{const r=await fn(); rec(n,!!r.pass,r.detail||r);}catch(e){rec(n,false,{error:String(e&&e.stack||e).slice(0,700)});}};
const sleep=(ms)=>p.sleep(ms);
const textOf=async()=>p.evalv(`document.body.innerText`);
const fetchRev=async()=>{const r=await fetch('http://127.0.0.1:8787/api/rooms/atlas-e2e-20261225/blueprint'); const j=await r.json(); return j.serverRevision ?? j.revision ?? null;};
const nodeIds=async()=>p.evalv(`[...document.querySelectorAll('.react-flow__node')].map(n=>n.getAttribute('data-id'))`);
const nodeRect=async(id)=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return null; const r=n.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);

await test('节点拖拽 + 撤销 + 重做',async()=>{
 await h.focus('demo-image-node'); await sleep(300); await h.closeInspector(); await sleep(400);
 const r0=await nodeRect('demo-image-node'); if(!r0)throw new Error('no node rect');
 const sx=r0.x+Math.min(60,r0.w/2), sy=r0.y+12;
 await p.drag(sx,sy,sx+90,sy+55); await sleep(800);
 const r1=await nodeRect('demo-image-node');
 await h.clickTitle('撤销 (Ctrl+Z)'); await sleep(600); const r2=await nodeRect('demo-image-node');
 await h.clickTitle('重做 (Ctrl+Y)'); await sleep(600); const r3=await nodeRect('demo-image-node');
 await h.clickTitle('撤销 (Ctrl+Z)'); await sleep(500); const r4=await nodeRect('demo-image-node');
 const moved=Math.abs((r1.x-r0.x)-90)>20||Math.abs((r1.y-r0.y)-55)>20;
 return {pass:moved&&Math.abs(r2.x-r0.x)<3&&Math.abs(r2.y-r0.y)<3&&Math.abs(r3.x-r1.x)<3&&Math.abs(r4.x-r0.x)<3,detail:{before:r0,afterDrag:r1,afterUndo:r2,afterRedo:r3,afterUndo2:r4}}
});
await test('模板库添加空白控件 + 控件数变化 + 撤销',async()=>{
 const b=await nodeIds();
 const btn=await setTemplateClick();
 await sleep(1200);
 const a=await nodeIds();
 const added=a.filter(x=>!b.includes(x));
 const newRect=added.length?await nodeRect(added[0]):null;
 const txt=await textOf(); const status=(txt.match(/已[^\\n]{0,30}(添加|创建|控件)[^\\n]{0,40}/)||[])[0]||'';
 await h.clickTitle('撤销 (Ctrl+Z)'); await sleep(700); const c=await nodeIds();
 return {pass:added.length===1&&!!newRect&&c.length===b.length,detail:{beforeCount:b.length,afterCount:a.length,added,newRect,status,afterUndoCount:c.length}};
});
await test('保存到服务端（test room only）',async()=>{
 const rev0=await fetchRev();
 await h.clickTitle('保存到服务端'); await sleep(2500);
 const rev1=await fetchRev(); const txt=await textOf();
 const status=(txt.match(/(已保存|保存成功|已发布|同步)[^\\n]{0,60}/)||[])[0]||'';
 return {pass:rev1!==rev0,detail:{rev0,rev1,status}};
});
fs.writeFileSync(process.env.TEMP+'/e2e-batch6-results.json',JSON.stringify({results,errors:p.errors,bad:p.bad},null,2)); console.log('ERR',p.errors,'BAD',p.bad.slice(0,3)); await p.close(); process.exit(0);

async function setTemplateClick(){
 const r=await p.evalv(`(()=>{const bs=[...document.querySelectorAll('button')].filter(b=>(b.title||'').startsWith('直接添加到画布中央')); const vis=bs.filter(b=>{const q=b.getBoundingClientRect();return q.width>0&&q.height>0;}); if(!vis.length)return null; const b=vis[0]; const q=b.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2,title:b.title};})()`);
 if(!r)throw new Error('template add button not found'); await p.clickAt(r.x,r.y); return r;
}
