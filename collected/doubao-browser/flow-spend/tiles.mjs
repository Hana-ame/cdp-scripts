import { connect } from './cdp-lib.mjs';
const c = await connect();
const out = await c.evaluate(`(()=>{ const tiles=[...document.querySelectorAll('flow-grid-tile-container')].map(t=>({label:t.getAttribute('aria-label'), txt:t.innerText.replace(/\\n+/g,' | ').slice(0,160), hasVideo:!!t.querySelector('video'), html: t.innerHTML.length})); return JSON.stringify(tiles, null, 1); })()`);
console.log(out);
c.close();
