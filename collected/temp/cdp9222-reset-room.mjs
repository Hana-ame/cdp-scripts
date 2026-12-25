import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:8000,reuseUrl:'atlas-e2e-20261225'});
const res=await p.evalv(`(async()=>{
 const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('atlas-hybrid-canvas-db',2);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
 const db=await open();
 const get=(k)=>new Promise((res,rej)=>{const tx=db.transaction('kv','readonly');const q=tx.objectStore('kv').get(k);q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error);});
 const put=(k,v)=>new Promise((res,rej)=>{const tx=db.transaction('kv','readwrite');const q=tx.objectStore('kv').put(v,k);q.onsuccess=()=>res(true);q.onerror=()=>rej(q.error);});
 const slot='atlas-hybrid-local-overlay-v1:room:atlas-e2e-20261225';
 const main=await get('atlas-hybrid-local-overlay-v1'); const cur=await get(slot);
 const next={...(cur||{}), runtimeVars:{...(main?.runtimeVars||{})}, nodePatches:{}, annotationOverrides:{}, edgeRuntime:{}, trustedRemoteScripts:cur?.trustedRemoteScripts||{}};
 await put(slot,next); return {keys:Object.keys(next.runtimeVars).length};
})()`);
console.log('reset overlay',res); await p.send('Page.reload'); await p.sleep(8000); console.log('reloaded url', await p.evalv('location.href')); await p.close(); process.exit(0);
