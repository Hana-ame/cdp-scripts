import { connect } from './kb-cdp.mjs';
import fs from 'node:fs';

const targetId = process.argv[2];
const out = process.argv[3] || `raw-s1-existing-${targetId}.txt`;
const maxPosts = Number(process.argv[4] || 20);
const b = await connect();
const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
const evalJs = async (expression) => {
  const r = await b.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (r?.exceptionDetails) throw new Error(r.exceptionDetails.text || 'eval failed');
  return r?.result?.value;
};
const title = await evalJs('document.title');
const url = await evalJs('location.href');
const info = await evalJs(`(() => {
  const subject = (document.querySelector('#thread_subject')?.innerText || document.querySelector('#thread_subject')?.textContent || document.title || '').trim();
  const postNodes = [...document.querySelectorAll('#postlist > div[id^="post_"], div[id^="post_"]')];
  const seen = new Set();
  const posts = [];
  for (const n of postNodes) {
    const id = n.id || '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const author = (n.querySelector('.authi .xw1, .favatar .xw1, .pi .authi a')?.innerText || '').trim();
    const timeEl = n.querySelector('.authi em, .pi em');
    const time = (timeEl?.innerText || timeEl?.title || '').trim();
    const contentEl = n.querySelector('.pcb .t_f, .pcb .message, .t_f, td.t_f');
    const text = (contentEl?.innerText || '').replace(/\\n{3,}/g, '\\n\\n').trim();
    if (text) posts.push({ id, author, time, text });
  }
  return JSON.stringify({ subject, href: location.href, postCount: posts.length, posts });
})()`);
const data = JSON.parse(info || '{}');
let outText = `# ${data.subject || title}\nURL: ${url}\nPosts on page: ${data.postCount}\n\n`;
for (const [i, p] of (data.posts || []).slice(0, maxPosts).entries()) {
  outText += `--- ${i + 1} | ${p.author || '?'} | ${p.time || ''} | ${p.id} ---\n${p.text.slice(0, 2500)}\n\n`;
}
fs.writeFileSync(out, outText, 'utf8');
console.log('TITLE', title);
console.log('URL', url);
console.log('POSTS', data.postCount);
console.log(outText.slice(0, 12000));
try { b.ws.close(); } catch {}