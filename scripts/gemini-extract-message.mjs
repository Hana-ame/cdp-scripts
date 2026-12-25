import fs from 'node:fs';
const [target, outfile] = process.argv.slice(2);
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
ws.onopen = () => ws.send(JSON.stringify({id: 1, method: 'Runtime.evaluate', params: {expression: `(() => {
  const cs = [...document.querySelectorAll('.response-container')];
  const last = cs[cs.length - 1];
  if (!last) return '';
  const mc = last.querySelector('.message-content') || last;
  const out = [];
  const blocks = new Set(['P','DIV','LI','H1','H2','H3','H4','H5','H6','PRE','BR','TR','BLOCKQUOTE','SECTION','ARTICLE','UL','OL','TABLE']);
  function walk(n) {
    if (n.nodeType === 3) { out.push(n.nodeValue); return; }
    if (n.nodeType !== 1) return;
    const tag = n.tagName;
    if (tag === 'BR') { out.push('\\n'); return; }
    if (tag === 'LI') out.push('\\n- ');
    if (blocks.has(tag) && tag !== 'LI') out.push('\\n');
    for (const c of n.childNodes) walk(c);
    if (blocks.has(tag) && tag !== 'LI') out.push('\\n');
  }
  walk(mc);
  return out.join('');
})()`, returnByValue: true}}));
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id === 1) {
    const text = (m.result?.result?.value || '').replace(/\n{3,}/g, '\n\n').trim();
    fs.writeFileSync(outfile, text + '\n', 'utf8');
    console.log('saved', outfile, 'chars', text.length);
    process.exit(0);
  }
};
setTimeout(() => process.exit(2), 20000);