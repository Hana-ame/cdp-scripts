import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300);
const r=await p.evalv(`(()=>[...document.querySelectorAll('button')].map(b=>{const q=b.getBoundingClientRect();if(q.width<10||q.height<10)return null;return {t:(b.innerText||'').replace(/\\s+/g,' ').trim().slice(0,24),title:(b.title||b.getAttribute('aria-label')||'').slice(0,50),x:Math.round(q.x),y:Math.round(q.y)};}).filter(Boolean).filter(x=>x.title||['撤销','重做','保存','发布','导入','导出','历史','模板','协同','注释','小地图','框选'].some(k=>x.t.includes(k))))()`);
console.log(JSON.stringify(r,null,1)); await p.close(); process.exit(0);
