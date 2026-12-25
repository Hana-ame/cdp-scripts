import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/',{wait:9000});
const dump=async(tag)=>console.log(tag, JSON.stringify(await p.evalv(`(()=>({
 nodes:[...document.querySelectorAll('.react-flow__node')].map(n=>{const r=n.getBoundingClientRect();return {id:n.getAttribute('data-id'),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};}).filter(x=>x.w>0),
 text:document.body.innerText.slice(0,300), zoom:document.querySelector('.react-flow__viewport')?.style.transform
}))()`)));
await dump('BEFORE');
const fit=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title&&b.title.startsWith('适配视图'));if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
if(fit){ await p.clickAt(fit.x,fit.y); await p.sleep(2500); }
await dump('AFTER_FIT');
console.log('ERR',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);
