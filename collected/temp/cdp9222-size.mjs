import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:8000});
console.log(await p.evalv(`({w:innerWidth,h:innerHeight,dpr:devicePixelRatio})`));
await p.close(); process.exit(0);
