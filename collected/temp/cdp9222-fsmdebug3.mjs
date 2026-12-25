import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:8500,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300);
const h=attach(p);
console.log('focus 状态 A =>', await h.focus('状态 A：IDLE 待机')); await p.sleep(2000);
console.log('scale',await p.evalv(`document.querySelector('.react-flow__viewport').style.transform`),'fsm?',await p.evalv(`!!document.querySelector('.react-flow__node[data-id="fsm-idle"]')`));
console.log('efsm?',await p.evalv(`!!document.querySelector('.react-flow__node[data-id="efsm-idle"]')`),'nodes',await p.evalv(`document.querySelectorAll('.react-flow__node').length`));
console.log('errors',p.errors); await p.close(); process.exit(0);
