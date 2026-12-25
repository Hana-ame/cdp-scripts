import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const click = await c.evaluate(`(()=>{const g=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='开始生成'); if(!g) return 'no gen'; g.click(); return 'clicked';})()`);
console.log(click);
await sleep(1500);
console.log('TEXT:', (await c.evaluate(`document.body.innerText.replace(/\\n+/g,' | ').slice(0,2500)`)));
c.close();
