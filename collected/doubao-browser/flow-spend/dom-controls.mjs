import { connect } from './cdp-lib.mjs';
const c = await connect();
const out = await c.evaluate(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const els=[...document.querySelectorAll('button, [role=button], [role=combobox], [role=radio], [role=option], [role=switch], [contenteditable=true], textarea, input')].filter(vis).map(e=>({tag:e.tagName,role:e.getAttribute('role'),aria:e.getAttribute('aria-label'),txt:(e.innerText||e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,100),cls:(e.className&&e.className.toString().slice(0,120))||''})); return JSON.stringify(els);})()`);
console.log(out);
c.close();
