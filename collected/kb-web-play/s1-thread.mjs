import { openPage } from './kb-cdp.mjs';
import fs from 'node:fs';

const url = process.argv[2];
const out = process.argv[3] || 'raw-s1-thread.txt';
const maxPosts = Number(process.argv[4] || 20);
const page = await openPage(url);
const title = await page.evalJs('document.title');
const info = await page.evalJs(`(() => {
  const subject = (document.querySelector('#thread_subject')?.innerText || document.querySelector('#thread_subject')?.textContent || document.title || '').trim();
  const postNodes = [...document.querySelectorAll('#postlist > div[id^="post_"], div[id^="post_"]')];
  const seen = new Set();
  const posts = [];
  for (const n of postNodes) {
    const id = n.id || '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const author = (n.querySelector('.authi .xw1, .favatar .xw1, .pi .authi a')?.innerText || '').trim();
    const time = (n.querySelector('.authi em, .pi em')?.innerText || '').trim();
    const contentEl = n.querySelector('.pcb .t_f, .pcb .message, .t_f, td.t_f');
    const text = (contentEl?.innerText || '').replace(/\\n{3,}/g, '\\n\\n').trim();
    if (text) posts.push({ id, author, time, text });
  }
  const pages = [...document.querySelectorAll('.pgt a, .pg a')].map(a => a.innerText.trim()).filter(Boolean);
  const lastHref = document.querySelector('.pgt a.last, .pg a.last, a.last')?.href || '';
  return JSON.stringify({ subject, postCount: posts.length, pages, lastHref, posts });
})()`);
const data = JSON.parse(info || '{}');
let outText = `# ${data.subject || title}\nURL: ${url}\nPosts on page: ${data.postCount}\nPages: ${(data.pages || []).join(' ')}\nLast: ${data.lastHref || ''}\n\n`;
for (const [i, p] of (data.posts || []).slice(0, maxPosts).entries()) {
  outText += `--- ${i + 1} | ${p.author || '?'} | ${p.time || ''} | ${p.id} ---\n${p.text.slice(0, 2500)}\n\n`;
}
fs.writeFileSync(out, outText, 'utf8');
console.log('TITLE', title);
console.log('SUBJECT', data.subject);
console.log('POSTS', data.postCount, 'PAGES', (data.pages || []).join(' '), 'LAST', data.lastHref);
console.log(outText.slice(0, 12000));
await page.close();