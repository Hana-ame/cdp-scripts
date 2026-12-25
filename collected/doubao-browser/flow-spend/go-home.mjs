import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
await c.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='首页'); if(b){b.click(); return 'ok';} location.href='https://flow.google.com/?pli=1'; return 'href';})()`);
await sleep(3000);
console.log(await c.evaluate(`JSON.stringify({url:location.href, text:document.body.innerText.slice(0,2000)})`));
c.close();
