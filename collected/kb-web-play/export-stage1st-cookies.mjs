import { connect } from './kb-cdp.mjs';
import fs from 'node:fs';
const out = process.argv[2];
if (!out) { console.log('usage: node export-stage1st-cookies.mjs <out-file>'); process.exit(1); }
const b = await connect();
let res;
try {
  res = await b.send('Storage.getCookies', {});
} catch (e) {
  console.log('Storage.getCookies ERR', String(e.message || e));
  try { res = await b.send('Network.getAllCookies', {}); } catch (e2) { console.log('Network.getAllCookies ERR', String(e2.message || e2)); }
}
const cookies = (res?.cookies || []).filter(c => /stage1st\.com$/i.test(c.domain.replace(/^\./, '')) || /stage1st\.com/i.test(c.domain));
console.log('cookies count', cookies.length);
for (const c of cookies) console.log(c.domain, c.name, 'expires=' + c.expires, 'httpOnly=' + c.httpOnly, 'secure=' + c.secure, 'valueLen=' + String(c.value || '').length);
const lines = ['# Netscape HTTP Cookie File', '# exported from local 9222 CDP browser for stage1st; delete after use', ''];
for (const c of cookies) {
  const domain = c.domain.startsWith('.') ? c.domain : '.' + c.domain;
  const flag = c.httpOnly ? '#HttpOnly_' + domain : domain;
  const secure = c.secure ? 'TRUE' : 'FALSE';
  const expires = c.session || !c.expires || c.expires < 0 ? 0 : Math.floor(c.expires);
  lines.push([flag, 'TRUE', c.path || '/', secure, expires, c.name, c.value || ''].join('\t'));
}
fs.writeFileSync(out, lines.join('\n') + '\n', 'utf8');
console.log('written', out, 'bytes', Buffer.byteLength(lines.join('\n') + '\n'));
try { b.ws.close(); } catch {}