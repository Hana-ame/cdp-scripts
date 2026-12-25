import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const r = await c.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='完成'); if(b){b.click(); return 'clicked 完成';} return 'no button';})()`);
console.log(r);
await sleep(1500);
console.log(JSON.stringify({url: await c.evaluate('location.href'), tiles: await c.evaluate(`document.querySelectorAll('flow-grid-tile-container').length`)}));
c.close();
