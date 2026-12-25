import { openPage } from './kb-cdp.mjs';
const page = await openPage('https://news.ycombinator.com/');
const links = await page.evalJs(`JSON.stringify([...document.querySelectorAll('tr.athing')].map(tr => {
  const a = tr.querySelector('a.titlelink, .titleline > a');
  const rank = tr.querySelector('.rank')?.innerText || '';
  const sub = tr.nextElementSibling;
  const score = sub?.querySelector('.score')?.innerText || '';
  const by = sub?.querySelector('.hnuser')?.innerText || '';
  const age = sub?.querySelector('.age')?.innerText || '';
  const com = sub?.querySelector('a[href^="item?id="]:last-child')?.innerText || '';
  const href = a?.href || '';
  return {rank, title:a?.innerText||'', href, score, by, age, comments:com};
}))`);
for (const s of JSON.parse(links)) console.log([s.rank, s.title, s.href, s.score, s.by, s.age, s.comments].join(' | '));
await page.close();