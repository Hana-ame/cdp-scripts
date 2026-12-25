import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const txt=async(id)=>(await h.nodeText(id))?.replace(/\n+/g,' | ')||'';
await h.focus('eg-all-in-one'); await p.sleep(300); await h.closeInspector(); await p.sleep(400);
console.log('before', (await txt('eg-all-in-one')).match(/测试 \+1 \(\d+\)/)?.[0]);
const r=await h.clickNode('eg-all-in-one','测试 +1 (0)'); console.log('click',JSON.stringify(r).slice(0,160));
for(let i=1;i<=8;i++){await p.sleep(1000); const t=await txt('eg-all-in-one'); console.log('t+'+i, t.match(/测试 \+1 \(\d+\)/)?.[0], t.match(/on\("egInc"\)[^|]*/)?.[0]?.slice(0,100)||t.slice(-90));}
// onSubmit test via click focus keyboard
const field=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('试一下 onSubmit')); if(!e)return null; e.scrollIntoView({block:'center'}); const q=e.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2};})()`);
console.log('field',field); if(field){await p.clickAt(field.x,field.y); await p.typeText('hello-atlas'); await p.sleep(400); console.log('value after type', await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('试一下 onSubmit'));return e?.value;})()`)); await p.key('Enter','Enter',13); for(let i=1;i<=6;i++){await p.sleep(1000); console.log('submit t+'+i, (await txt('eg-all-in-one')).match(/onSubmit[^|]*/)?.[0]||'none');}}
console.log('errors',p.errors,'bad',p.bad.slice(0,3)); await p.close(); process.exit(0);
