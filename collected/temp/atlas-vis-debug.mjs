import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas();
await p.send('Page.bringToFront'); await p.sleep(500);
console.log(await p.evalv(`JSON.stringify({vis:document.visibilityState,hidden:document.hidden,hasFocus:document.hasFocus(),inner:[innerWidth,innerHeight],outer:[outerWidth,outerHeight],screen:[screen.width,screen.height],url:location.href})`));
const r=await p.send('Target.getTargetInfo').catch(e=>String(e));
console.log('targetinfo',JSON.stringify(r));
await p.close();