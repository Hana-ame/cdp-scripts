import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
await c.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText.includes('新建项目')); b.click(); return 'clicked';})()`);
await sleep(2500);
const info = await c.evaluate(`JSON.stringify({href:location.href,title:document.title,text:document.body.innerText.slice(0,3000)})`);
console.log(info);
c.close();
