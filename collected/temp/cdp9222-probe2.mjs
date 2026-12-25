import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/',{wait:10000});
const r=await p.evalv(`(()=>({ready:document.readyState,root:(document.getElementById('root')||{}).innerHTML?.slice(0,300),scripts:[...document.scripts].map(s=>s.src),text:document.body.innerText.slice(0,800)}))()`);
console.log(JSON.stringify(r,null,2)); console.log('ERRORS',p.errors,'BAD',p.bad, 'REQ',p.requests.filter(x=>x.url.includes('/api')||x.url.includes('index-')).slice(-10));
await p.close(); process.exit(0);
