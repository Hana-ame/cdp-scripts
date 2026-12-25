import { connect } from './kb-cdp.mjs';
const targetId = process.argv[2];
const b = await connect();
const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
const r = await b.send('Runtime.evaluate', { expression: `JSON.stringify({title:document.title,url:location.href,focus:document.hasFocus(),vis:document.visibilityState,wd:navigator.webdriver,text:document.body.innerText})`, returnByValue: true }, sessionId);
const v = JSON.parse(r.result.value);
console.log('TITLE', v.title, 'URL', v.url, 'FOCUS', v.focus, 'VIS', v.vis, 'WEBDRIVER', v.wd);
console.log('TEXT', v.text.slice(0, 800));
try { b.ws.close(); } catch {}