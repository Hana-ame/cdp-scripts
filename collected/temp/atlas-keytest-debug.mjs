import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
console.log('vis',await p.evalv(`JSON.stringify({v:document.visibilityState,h:document.hasFocus(),active:document.activeElement?.tagName})`));
await p.evalv(`window.__keys=[]; window.addEventListener('keydown',e=>window.__keys.push({key:e.key,code:e.code,prevented:e.defaultPrevented,target:e.target?.tagName}),true);`);
for(const k of ['f','g','0','a']){
  await p.evalv(`window.__keys=[];`);
  const code = k==='0'?'Digit0':'Key'+k.toUpperCase();
  const vk = k.toUpperCase().charCodeAt(0);
  const r1=await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,text:k});
  const r2=await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk});
  await sleep(300);
  console.log(k,'r1',JSON.stringify(r1),'keys',await p.evalv(`JSON.stringify(window.__keys)`), 'vis', await p.evalv(`document.visibilityState`));
}
await p.close();