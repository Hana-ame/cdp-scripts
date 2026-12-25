import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9500});
const clickTitle=async(prefix)=>{const r=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&((b.title||'').startsWith(${JSON.stringify(prefix)})||(b.getAttribute('aria-label')||'')===${JSON.stringify(prefix)});});if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,title:b.title||b.getAttribute('aria-label')};})()`);if(!r)return {missing:true};await p.clickAt(r.x,r.y);await p.sleep(500);return r;};
console.log('click',await clickTitle('房间目录'));
await p.sleep(2500);
console.log(JSON.stringify(await p.evalv(`({url:location.href,nodes:document.querySelectorAll('.react-flow__node').length,text:document.body.innerText.slice(0,300),status:[...document.querySelectorAll('*')].map(e=>e.innerText).filter(t=>t&&t.includes('已切换到房间目录')).slice(-1)[0]})`)));
console.log('ERR',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);
