import { connect } from './cdp-lib.mjs';
const c = await connect();
const out = await c.evaluate(`(()=>{ const vids=[...document.querySelectorAll('video')].map(v=>({src:(v.src||'').slice(0,80),dur:v.duration,rs:v.readyState,w:v.videoWidth})); const txt=document.body.innerText; const pcts=[...txt.matchAll(/(\\d+)%/g)].map(m=>m[0]); return JSON.stringify({videoCount:vids.length, vids, pcts, len:txt.length, tail:txt.slice(-600)}); })()`);
console.log(out);
c.close();
