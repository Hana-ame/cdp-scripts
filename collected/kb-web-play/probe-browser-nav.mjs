import { connect, sleep } from './kb-cdp.mjs';

const targetId = process.argv[2] || process.env.S1_TARGET;
const url = process.argv[3] || 'https://stage1st.com/2b/forum.php?mod=viewthread&tid=2296734&page=1';
if (!targetId) { console.log('usage: node probe-browser-nav.mjs <targetId> [url] (or set S1_TARGET)'); process.exit(1); }

const b = await connect();
const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
try { await b.send('Page.enable', {}, sessionId); } catch {}
try { await b.send('Runtime.enable', {}, sessionId); } catch {}
await b.send('Page.navigate', { url }, sessionId);
for (let i=0;i<20;i++) {
  await sleep(500);
  try {
    const r = await b.send('Runtime.evaluate', { expression: 'JSON.stringify({rs:document.readyState,url:location.href.replace(/[?&](u_atoken|u_asig)=[^&]*/g,""),title:document.title,body:(document.body?document.body.innerText.length:0),hasPost:!!document.querySelector("[id^=post_]")})', returnByValue: true }, sessionId);
    console.log(i, r?.result?.value);
    const j = JSON.parse(r?.result?.value || '{}');
    if (j.rs === 'complete' && j.url && !j.url.includes('about:blank') && (j.hasPost || j.title.includes('验证') || j.title.includes('Verification') || (j.body||0)>5000)) break;
  } catch(e) { console.log('err', String(e.message||e)); }
}
b.ws.close();