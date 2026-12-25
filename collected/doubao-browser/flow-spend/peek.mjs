import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const info = await c.evaluate(`JSON.stringify({href:location.href,title:document.title,ready:document.readyState,text:document.body.innerText.slice(0,5000)})`);
console.log(info);
c.close();
