(() => {
  const ins = Array.from(document.querySelectorAll('input[type=file]')).map((el,i)=>({i, outer:el.outerHTML.slice(0,400), accept:el.accept}));
  return JSON.stringify({count:ins.length, ins});
})()