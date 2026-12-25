import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:8500,reuseUrl:'atlas-e2e-20261225'});
await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')); if(b)b.click();})()`); await p.sleep(500);
for(const q of ['demo-slider-node','fsm-idle','状态 A','状态机监视器']){
 await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(q)}); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await p.sleep(500);
 const rows=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const root=e.closest('div.fixed')||e.parentElement.parentElement.parentElement.parentElement; return [...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')).map(b=>b.innerText.replace(/\\n+/g,' | ').slice(0,80));})()`);
 console.log(q, rows);
}
console.log('errors',p.errors); await p.close(); process.exit(0);
