import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
await h.focus('fsm-idle'); await p.sleep(700); console.log('closed',await h.closeInspector()); await p.sleep(500);
const info=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="fsm-idle"]'); if(!n)return {noNode:true}; const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('启动')); if(!b)return {noBtn:true,btns:[...n.querySelectorAll('button')].map(x=>x.innerText)}; const r=b.getBoundingClientRect(); const cx=r.x+r.width/2,cy=r.y+r.height/2; const top=document.elementFromPoint(cx,cy); return {rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],cx,cy,topOk:top===b||b.contains(top),top:top?top.tagName+'.'+String(top.className).slice(0,60):null,topText:(top?.innerText||'').slice(0,40),disabled:b.disabled,text:b.innerText};})()`);
console.log('info',JSON.stringify(info));
if(info.cx){const res=await p.clickAt(info.cx,info.cy); console.log('clickres',JSON.stringify(res).slice(0,200)); await p.sleep(2000);}
console.log('idle after',(await h.nodeText('fsm-idle'))?.replace(/\n+/g,' | ').slice(0,240));
// read monitor text
console.log('monitor',(await h.nodeText('fsm-monitor'))?.replace(/\n+/g,' | ').slice(0,220));
const rv=await p.evalv(`(async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('atlas-hybrid-canvas-db',2);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}); return await new Promise(res=>{const q=db.transaction('kv','readonly').objectStore('kv').get('atlas-hybrid-local-overlay-v1:room:atlas-e2e-20261225');q.onsuccess=()=>{const v=q.result?.runtimeVars||{}; res({idle:v['fsm-idle'],running:v['fsm-running'],monitor:v['fsm-monitor']});};});})()`);
console.log('runtimeVars',JSON.stringify(rv).slice(0,600));
console.log('errors',p.errors,'bad',p.bad.slice(0,5)); await p.close(); process.exit(0);
