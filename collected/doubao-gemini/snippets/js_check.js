JSON.stringify({
  href: location.href,
  title: document.title,
  ta: document.querySelector('div[role=textbox][aria-label="Enter a prompt for Gemini"]')?.innerText?.slice(-200),
  nresp: document.querySelectorAll('model-response').length,
  last: document.querySelectorAll('model-response')[document.querySelectorAll('model-response').length-1]?.innerText?.slice(-1200)
})