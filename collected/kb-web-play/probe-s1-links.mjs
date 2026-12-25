import { connect } from './kb-cdp.mjs';

const targetId = process.argv[2] || process.env.S1_TARGET;
if (!targetId) { console.log('usage: node probe-s1-links.mjs <targetId> (or set S1_TARGET)'); process.exit(1); }

const b = await connect();
const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
const expr = `JSON.stringify({href: location.href, title: document.title, links: [...document.querySelectorAll('a')].slice(0,20).map(a=>({t:(a.innerText||'').trim().slice(0,20), h:a.getAttribute('href')}))})`;
const res = await b.send('Runtime.evaluate', { expression: expr, returnByValue: true }, sessionId);
console.log(res?.result?.value);
b.ws.close();