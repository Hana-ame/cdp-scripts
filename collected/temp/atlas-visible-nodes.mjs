import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas();
const r=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node[data-id]')].filter(n=>n.getBoundingClientRect().width>0).map(n=>{const r=n.getBoundingClientRect(); return {id:n.getAttribute('data-id'),title:n.innerText.split('\\n')[0].slice(0,30),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};}))`);
console.log(r);
await p.close();