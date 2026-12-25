import { openPage } from './kb-cdp.mjs';
const p = await openPage('https://grugbrain.dev/');
const hs = await p.evalJs(`JSON.stringify([...document.querySelectorAll('h1,h2,h3,h4')].map(h => h.tagName + ': ' + h.innerText.trim()))`);
console.log(hs);
const more = await p.evalJs(`document.body.innerText.slice(12000, 28000)`);
console.log('---MORE---');
console.log(more);
await p.close();