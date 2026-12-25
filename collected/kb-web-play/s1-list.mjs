import { openPage } from './kb-cdp.mjs';
import fs from 'node:fs';

const url = process.argv[2] || 'https://stage1st.com/2b/';
const out = process.argv[3] || 'raw-s1-list.txt';
const page = await openPage(url);
console.log('READY', page.ready, 'TITLE', await page.evalJs('document.title'), 'URL', await page.evalJs('location.href'));
const data = await page.evalJs(`(() => {
  const anchors = [...document.querySelectorAll('a')];
  const rows = [];
  const seen = new Set();
  for (const a of anchors) {
    const href = a.href || '';
    const text = (a.innerText || a.textContent || '').replace(/\\s+/g, ' ').trim();
    if (!text || text.length < 4) continue;
    if (!/thread-\\d+-/.test(href) && !/forum-\\d+-\\d+\\.html/.test(href)) continue;
    if (seen.has(href + '|' + text)) continue;
    seen.add(href + '|' + text);
    rows.push(href + '\\t' + text);
  }
  return rows.join('\\n');
})()`);
fs.writeFileSync(out, data || '', 'utf8');
console.log('SAVED', out, 'bytes', Buffer.byteLength(data || ''));
console.log((data || '').split('\n').slice(0, 80).join('\n'));
await page.close();