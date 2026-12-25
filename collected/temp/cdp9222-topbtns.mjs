import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:8500,reuseUrl:'atlas-e2e-20261225'});
const r=await p.evalv(`(()=>[...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0;}).map(b=>{const r=b.getBoundingClientRect();const t=(b.innerText||'').trim().replace(/\\s+/g,' ').slice(0,40);const title=(b.title||b.getAttribute('aria-label')||'').slice(0,60);return {t,title,x:Math.round(r.x),y:Math.round(r.y)};}).filter(x=>x.title||x.t).slice(0,80))()`);
console.log(JSON.stringify(r,null,1)); await p.close(); process.exit(0);
