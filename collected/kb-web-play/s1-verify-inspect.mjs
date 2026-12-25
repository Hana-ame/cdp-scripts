import { openPage, sleep } from './kb-cdp.mjs';
const page = await openPage(process.argv[2] || 'https://stage1st.com/2b/forum-4-1.html');
for (let i = 0; i < 4; i++) {
  await sleep(2000);
  console.log('--- t+' + ((i + 1) * 2) + 's ---');
  console.log('TITLE', await page.evalJs('document.title'), 'URL', await page.evalJs('location.href'));
  console.log('BODYLEN', await page.evalJs('document.body?.innerText?.length || 0'));
  console.log('BODYHTML', (await page.evalJs('document.body?.innerHTML || ""'))?.slice(0, 3000));
  console.log('SCRIPTS', await page.evalJs(`JSON.stringify([...document.scripts].map(s=>({src:s.src,text:(s.textContent||'').slice(0,300)})))`));
}
await page.close();