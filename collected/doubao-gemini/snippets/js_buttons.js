(() => {
  const rs = document.querySelectorAll('model-response');
  const last = rs[rs.length-1];
  const bs = Array.from(last.querySelectorAll('button')).map(b=>({al:b.getAttribute('aria-label'), txt:(b.innerText||'').slice(0,80), cls:b.className}));
  const links = Array.from(last.querySelectorAll('a')).map(a=>({href:a.href, dl:a.getAttribute('download'), txt:(a.innerText||'').slice(0,80)}));
  return JSON.stringify({btns:bs.slice(-20), links:links.slice(-10)});
})()