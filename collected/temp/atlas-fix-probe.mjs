import { openPage } from './cdp9222-lib.mjs';
const p = await openPage('http://127.0.0.1:8787/demo', { wait: 6000, isolated: true });
try {
  const info = await p.evalv(`(() => ({
    url: location.href,
    title: document.title,
    reactFlowNodes: document.querySelectorAll('.react-flow__node').length,
    reactFlowEdges: document.querySelectorAll('.react-flow__edge').length,
    status: document.body.innerText.slice(0, 500),
    errors: ${JSON.stringify([])}
  }))()`);
  console.log(JSON.stringify(info, null, 2));
  console.log('errors', JSON.stringify(p.errors));
  console.log('bad', JSON.stringify(p.bad));
} finally { await p.close(); }
