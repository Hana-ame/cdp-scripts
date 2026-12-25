(() => {
  const ins = Array.from(document.querySelectorAll('input[type=file]'));
  return JSON.stringify(ins.map((el,i)=>{
    let p=el, chain=[];
    for(let d=0;d<6 && p;d++){ p=p.parentElement; if(p) chain.push((p.tagName||'')+'.'+(p.className||'').toString().slice(0,60)); }
    const r=el.getBoundingClientRect();
    return {i, chain, rect:[r.x,r.y,r.width,r.height], outerStart:el.outerHTML.slice(0,120)};
  }));
})()