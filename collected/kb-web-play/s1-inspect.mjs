import { openPage } from './kb-cdp.mjs';
const page = await openPage(process.argv[2] || 'https://stage1st.com/2b/');
console.log('TITLE', await page.evalJs('document.title'), 'URL', await page.evalJs('location.href'));
console.log('BODY', (await page.evalJs('document.body.innerText'))?.slice(0, 2000));
console.log('HTML', (await page.evalJs('document.documentElement.outerHTML'))?.slice(0, 6000));
console.log('IFRAMES', await page.evalJs(`JSON.stringify([...document.querySelectorAll('iframe')].map(f=>f.src))`));
const cookies = await page.send('Network.getAllCookies', {}).catch(e => ({error:String(e)}));
console.log('COOKIES', JSON.stringify(cookies?.cookies?.map(c=>({name:c.name,domain:c.domain,valueLen:String(c.value||'').length,httpOnly:c.httpOnly,secure:c.secure})) || cookies).slice(0,1000));
await page.close();