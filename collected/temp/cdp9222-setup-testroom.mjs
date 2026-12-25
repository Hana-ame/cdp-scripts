import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:8000});
const res=await p.evalv(`(async()=>{
 const main=await fetch('/api/rooms/atlas-main/blueprint').then(r=>r.json());
 const body={blueprint:main.blueprint, summary:'e2e baseline copy from atlas-main'};
 const r=await fetch('/api/rooms/atlas-e2e-20261225/blueprint/publish',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)});
 return {status:r.status,text:(await r.text()).slice(0,300),nodes:Object.keys(main.blueprint.nodes).length};
})()`);
console.log(JSON.stringify(res));
await p.evalv(`location.reload()`); await p.sleep(9500);
console.log(JSON.stringify(await p.evalv(`(()=>({url:location.href,nodes:document.querySelectorAll('.react-flow__node').length,text:document.body.innerText.slice(0,80)}))()`)));
console.log('ERR',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);
