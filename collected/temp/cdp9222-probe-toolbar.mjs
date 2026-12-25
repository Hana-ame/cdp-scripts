import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/',{wait:9000});
const r=await p.evalv(`(()=>({
 title:document.title,
 bundle:[...document.scripts].map(s=>s.src).filter(s=>s.includes('/assets/index-')).join(','),
 bodyText:document.body.innerText.slice(0,1200),
 controls:[...document.querySelectorAll('button,[role=button],select,input')].map(e=>{const r=e.getBoundingClientRect();if(r.width===0||r.height===0)return null;return {tag:e.tagName,title:e.getAttribute('title')||'',aria:e.getAttribute('aria-label')||'',text:(e.innerText||'').trim().slice(0,40),cls:(e.className||'').toString().slice(0,70),x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}).filter(Boolean)
}))()`);
console.log(JSON.stringify({title:r.title,bundle:r.bundle,controls:r.controls},null,2));
console.log('BODY:',r.bodyText);
console.log('ERRORS',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);
