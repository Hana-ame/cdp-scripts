import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:2500,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront');
console.log('url',await p.evalv('location.href'),'nodes',await p.evalv(`document.querySelectorAll('.react-flow__node').length`),'body', (await p.evalv('document.body.innerText')).slice(0,160).replace(/\n+/g,' | '));
console.log('errors',p.errors); await p.close(); process.exit(0);
