import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:8500,reuseUrl:'atlas-e2e-20261225'}); const h=attach(p);
console.log('focus fsm-idle(title) =>',await h.focus('状态 A：IDLE 待机'), await h.state());
console.log('fsm node?', await p.evalv(`!!document.querySelector('.react-flow__node[data-id="fsm-idle"]')`));
console.log('errors',p.errors); await p.close(); process.exit(0);
