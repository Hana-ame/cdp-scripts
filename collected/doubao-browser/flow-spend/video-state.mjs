import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
await sleep(4000);
const st = await c.evaluate(`(()=>{ const v=document.querySelector('video'); if(!v) return 'no video'; return JSON.stringify({src:(v.currentSrc||v.src||'').slice(0,160), dur:v.duration, rs:v.readyState, ns:v.networkState, vw:v.videoWidth, vh:v.videoHeight, paused:v.paused, err:v.error&&v.error.message}); })()`);
console.log(st);
c.close();
