import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const p = await openPage('http://127.0.0.1:8787/demo', { wait: 5000, isolated: true });
const h = attach(p);
try {
  for (const q of ['拖动条','图片按钮','状态机监视器','Markdown','Fetch 执行卡','GitProxy']) {
    const ok = await h.focus(q);
    const info = await p.evalv(`(() => {
      const sel = ${JSON.stringify(q)};
      const nodes = [...document.querySelectorAll('.react-flow__node')].map(n=>({id:n.getAttribute('data-id'), txt:(n.innerText||'').replace(/\\n+/g,' | ').slice(0,260)}));
      return {sel, nodes};
    })()`);
    console.log('QUERY', q, 'focus=', ok);
    console.log(JSON.stringify(info.nodes, null, 2));
  }
  console.log('errors', JSON.stringify(p.errors)); console.log('bad', JSON.stringify(p.bad));
} finally { await p.close(); }
