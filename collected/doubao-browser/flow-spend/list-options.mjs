import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const out = await c.evaluate(`(()=>{const opts=[...document.querySelectorAll('mat-option,[role=option]')].map(e=>({t:e.innerText.trim().replace(/\\n+/g,' / '),html:e.outerHTML.slice(0,300)})); return JSON.stringify(opts);})()`);
console.log(out);
c.close();
