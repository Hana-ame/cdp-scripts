import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:1000,isolated:false,reuseUrl:'atlas-e2e-fix-20261225'});
await p.send('Page.bringToFront');
for(let i=1;i<=12;i++){
  await sleep(2000);
  const st=await p.evalv(`JSON.stringify({ready:document.readyState,len:document.body.innerText.length,nodes:document.querySelectorAll('.react-flow__node').length,btns:document.querySelectorAll('button').length,body:document.body.innerText.slice(0,200),bad:document.body.innerText.includes('检测不到后端')})`);
  console.log('T'+(i*2),st);
  const o=JSON.parse(st); if(o.nodes>0) break;
}
process.exit(0);