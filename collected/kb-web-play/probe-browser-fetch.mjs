import { connect } from './kb-cdp.mjs';

// Probe whether in-page fetch() with the page's own session token works.
// Does not print token values; pass a target id plus optional thread id.
const targetId = process.argv[2] || process.env.S1_TARGET;
const tid = process.argv[3] || '2296734';
if (!targetId) { console.log('usage: node probe-browser-fetch.mjs <targetId> [tid] (or set S1_TARGET)'); process.exit(1); }

const b = await connect();
const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
const expr = `(async()=>{ const u=new URL(location.href); const tok=u.searchParams.get('u_atoken'); const sig=u.searchParams.get('u_asig'); const target='https://stage1st.com/2b/forum.php?mod=viewthread&tid=${encodeURIComponent(tid)}&page=1&u_atoken='+encodeURIComponent(tok)+'&u_asig='+encodeURIComponent(sig); const r=await fetch(target,{credentials:'include'}); const t=await r.text(); const m=t.match(/<title>([\\s\\S]*?)<\\/title>/); return JSON.stringify({hasToken:!!tok,hasSig:!!sig,status:r.status,len:t.length,title:m?m[1]:'',head:t.slice(0,80)}); })()`;
const res = await b.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
console.log(res?.result?.value ?? JSON.stringify(res));
b.ws.close();