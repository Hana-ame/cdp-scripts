import { connect } from './cdp-lib.mjs';
const c = await connect();
const out = await c.evaluate(`(()=>{ const rows=[...document.querySelectorAll('.tile-row.virtual-item-container')]; const vp=document.querySelector('.cdk-virtual-scroll-viewport'); return JSON.stringify({rows:rows.length, vpScroll: vp? {top:vp.scrollTop, h:vp.scrollHeight, ch:vp.clientHeight}:null, rowHtml: rows[0]? rows[0].outerHTML.slice(0,3000):null}); })()`);
console.log(out);
c.close();
