import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
await h.focus('eg-reactive-onchange'); await p.sleep(300); await h.closeInspector(); await p.sleep(400);
const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]');const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='切为拒接连线'); if(!b)return 'noBtn'; b.click(); return 'clicked';})()`);
console.log('js click',r); await p.sleep(4000);
console.log('status tail',(await h.nodeText('eg-reactive-onchange'))?.replace(/\n+/g,' | ').slice(-200));
const st=await p.evalv(`(async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('atlas-hybrid-canvas-db',2);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}); return await new Promise(res=>{const q=db.transaction('kv','readonly').objectStore('kv').get('atlas-hybrid-local-overlay-v1:room:atlas-e2e-20261225');q.onsuccess=()=>{const v=q.result?.runtimeVars?.['eg-reactive-onchange']||{}; res({allowConnect:v.allowConnect,statusLine:v.statusLine});};});})()`);
console.log('store',st,'errors',p.errors); await p.close(); process.exit(0);
