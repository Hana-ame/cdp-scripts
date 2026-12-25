import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
for (let i=0;i<8;i++) { await c.send('Input.dispatchMouseEvent', { type:'mouseWheel', x:1000, y:500, deltaX:0, deltaY:-900 }); await sleep(250); }
await sleep(500);
const st = await c.evaluate(`(()=>{ const tiles=[...document.querySelectorAll('flow-grid-tile-container')]; const cnt={}; for(const t of tiles){ const l=t.getAttribute('aria-label'); cnt[l]=(cnt[l]||0)+1;} const busy=tiles.filter(t=>!!t.querySelector('[aria-busy=true],.loading,.pending,.processing')).length; const txt=document.querySelector('.tiles-container')?.innerText||''; return JSON.stringify({n:tiles.length, cnt, pctInText:/%/.test(txt), busy}); })()`);
console.log(st);
const s2 = await c.evaluate(`JSON.stringify({err:/重试|失败|已违规|不能生成/.test(document.body.innerText), creditTxt:(document.body.innerText.match(/点数/g)||[]).length})`);
console.log(s2);
c.close();
