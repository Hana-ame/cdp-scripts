import {openPage} from './cdp9222-lib.mjs';
import fs from 'node:fs';
const p=await openPage('http://localhost:8787/',{wait:9000});
const fit=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title&&b.title.startsWith('适配视图'));if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
await p.clickAt(fit.x,fit.y); await p.sleep(4000);
const data=await p.evalv(`(()=>({nodes:[...document.querySelectorAll('.react-flow__node')].map(n=>{const r=n.getBoundingClientRect();return {id:n.getAttribute('data-id'),rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],text:(n.innerText||'').replace(/\\n+/g,' | ').slice(0,700),ctrl:[...n.querySelectorAll('button,input,textarea,select,[role=button],[tabindex]')].filter(e=>{const q=e.getBoundingClientRect();return q.width>0&&q.height>0&&!e.hasAttribute('title');}).map(e=>(e.innerText||e.value||e.getAttribute('aria-label')||e.tagName).trim().slice(0,30)).filter(Boolean)};}),zoom:document.querySelector('.react-flow__viewport')?.style.transform,status:document.querySelector('[class*=status]')?.innerText||''}))()`);
fs.writeFileSync(process.env.TEMP+'/cdp-all-nodes.json',JSON.stringify(data,null,2));
console.log('count',data.nodes.length,'zoom',data.zoom);
for(const n of data.nodes){ if(n.id.startsWith('demo-')||n.id.startsWith('eg-')||n.id.startsWith('sem-')||n.id.startsWith('node-')) console.log('---',n.id,JSON.stringify(n.rect),'\n ',n.text.slice(0,320),'\n  CTRL:',n.ctrl.slice(0,20).join(' / '));}
console.log('ERR',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);
