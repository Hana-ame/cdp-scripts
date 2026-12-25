import fs from 'node:fs';
import { connect } from './cdp-lib.mjs';
const c = await connect();
await c.send('Page.bringToFront');
const r = await c.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(process.argv[2] || 'shot.png', Buffer.from(r.data, 'base64'));
console.log('saved');
c.close();
