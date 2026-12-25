import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/',{wait:9000});
console.log('vis',await p.evalv(`({vis:document.visibilityState,hidden:document.hidden,focus:document.hasFocus()})`));
await p.send('Page.bringToFront'); await p.sleep(500);
console.log('vis2',await p.evalv(`({vis:document.visibilityState,hidden:document.hidden,focus:document.hasFocus()})`));
await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title&&b.title.startsWith('定位')); if(b) b.click();})()`);
await p.sleep(300); await p.typeText('demo-slider-node'); await p.sleep(500); await p.key('Enter','Enter'); await p.sleep(3500);
console.log(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]');return n?n.innerText:null})()`));
await p.close(); process.exit(0);
