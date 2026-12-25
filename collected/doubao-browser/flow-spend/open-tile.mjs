import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const r = await c.evaluate(`(()=>{const t=document.querySelector('flow-grid-tile-container'); const b=t.querySelector('img,video')||t; const rr=b.getBoundingClientRect(); return JSON.stringify({x:rr.x+rr.width/2, y:rr.y+rr.height/2});})()`);
const p = JSON.parse(r);
for (const type of ['mouseMoved','mousePressed','mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x:p.x, y:p.y, button:'left', clickCount:1 });
await sleep(2500);
const st = await c.evaluate(`(()=>{ const vids=[...document.querySelectorAll('video')].map(v=>({dur:v.duration, rs:v.readyState, vw:v.videoWidth, vh:v.videoHeight, paused:v.paused, cur:v.currentTime})); return JSON.stringify({url:location.href, vids, text:document.body.innerText.slice(0,500)}); })()`);
console.log(st);
c.close();
