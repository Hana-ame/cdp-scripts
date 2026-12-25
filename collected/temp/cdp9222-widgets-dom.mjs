import {openPage} from './cdp9222-lib.mjs';
import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9500}); const h=attach(p);
for(const id of ['demo-pad2d-node','demo-image-button-node','demo-flow-checklist','demo-slider-node','demo-var-morph']){
 await h.focus(id); await p.sleep(900);
 const info=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return null; const r=n.getBoundingClientRect(); const els=[...n.querySelectorAll('button,[role=button],[role=slider],input,textarea')].map(e=>{const q=e.getBoundingClientRect(); const cx=q.x+q.width/2,cy=q.y+q.height/2; const top=document.elementFromPoint(cx,cy); return {tag:e.tagName,role:e.getAttribute('role'),type:e.getAttribute('type')||'',title:e.title||'',aria:e.getAttribute('aria-label')||'',text:(e.innerText||e.value||'').slice(0,30),rect:[Math.round(q.x),Math.round(q.y),Math.round(q.width),Math.round(q.height)],top: top===e||e.contains(top),topTag:top?top.tagName+'.'+String(top.className).slice(0,30):null};}); return {nodeRect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],els};})()`);
 console.log('====',id,JSON.stringify(info,null,1).slice(0,3200));
}
console.log('ERR',p.errors,'BAD',p.bad.slice(0,3)); await p.close(); process.exit(0);
