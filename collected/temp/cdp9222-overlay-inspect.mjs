import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:8500});
const res=await p.evalv(`(async()=>{
 const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('atlas-hybrid-canvas-db',2);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
 const db=await open();
 const get=(k)=>new Promise((res,rej)=>{const tx=db.transaction('kv','readonly');const q=tx.objectStore('kv').get(k);q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error);});
 const main=await get('atlas-hybrid-local-overlay-v1');
 const slot='atlas-hybrid-local-overlay-v1:room:atlas-e2e-20261225';
 const cur=await get(slot);
 const mainVars=main?.runtimeVars||{}; const rich=Object.entries(mainVars).filter(([k,v])=>v&&typeof v==='object'&&Array.isArray(v.contents)).map(([k])=>k);
 const summary={mainRuntimeKeys:Object.keys(mainVars).length, mainRichKeys:rich, curRuntimeKeys:Object.keys(cur?.runtimeVars||{}).length};
 return summary;
})()`);
console.log(JSON.stringify(res,null,2));
await p.close(); process.exit(0);
