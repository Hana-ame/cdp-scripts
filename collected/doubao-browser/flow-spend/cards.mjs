import { connect } from './cdp-lib.mjs';
const c = await connect();
const out = await c.evaluate(`(()=>{ const all=[...document.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>200 && r.height>100 && e.children.length>0 && /video|img|play_circle/i.test(e.innerHTML.slice(0,2000));}); const cands = [...document.querySelectorAll('[class*=card],[class*=tile],[class*=item]')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>150&&r.height>80}).slice(0,40).map(e=>({cls:String(e.className).slice(0,60), txt:e.innerText.replace(/\\n+/g,' | ').slice(0,120), aria:e.getAttribute('aria-label')})); return JSON.stringify({n:cands.length, cands}).slice(0, 5000); })()`);
console.log(out);
c.close();
