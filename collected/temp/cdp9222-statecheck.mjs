import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:3000,reuseUrl:'atlas-e2e-20261225'});
console.log(await p.evalv(`({tf:document.querySelector('.react-flow__viewport')?.style.transform, w:innerWidth,h:innerHeight, nodes:document.querySelectorAll('.react-flow__node').length, chunks:document.querySelectorAll('canvas').length, body:document.body.innerText.slice(0,80)})`));
await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('适配视图')); if(b)b.click();})()`); await p.sleep(1000);
console.log('after fit',await p.evalv(`({tf:document.querySelector('.react-flow__viewport')?.style.transform, nodes:document.querySelectorAll('.react-flow__node').length, body:document.body.innerText.includes('状态 A')})`));
await p.close(); process.exit(0);
