import { connect } from './cdp-lib.mjs';
const c = await connect();
const out = await c.evaluate(`(()=>{ const t=document.querySelector('flow-grid-tile-container'); const h=t.outerHTML; const i=h.indexOf('%'); const pcts=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && /^\\d+%$/.test((e.textContent||'').trim())).map(e=>({t:e.textContent.trim(), cls:String(e.className).slice(0,80), tag:e.tagName})); const idx=h.search(/progress/i); return JSON.stringify({pcts, around: idx>=0? h.slice(idx-400, idx+400) : null, hlen:h.length}); })()`);
console.log(out);
c.close();
