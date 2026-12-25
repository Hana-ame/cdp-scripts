# -*- coding: utf-8 -*-
import sys, json, time, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp_call import use, js, TARGET

def send_prompt_file(path, outpath=None, timeout=300):
    prompt=open(path,encoding='utf-8').read()
    use(TARGET)
    # verify href
    href=js("location.href")
    if '<CHAT_ID>' not in str(href):
        # navigate? shouldn't happen
        raise RuntimeError('wrong href '+str(href))
    n_before=int(js("document.querySelectorAll('model-response').length") or 0)
    # Focus textbox and insert text via JSON-escaped expression
    payload=json.dumps(prompt, ensure_ascii=False)
    expr = """
(() => {
  const ed=document.querySelector('div[role="textbox"][aria-label="Enter a prompt for Gemini"]');
  if(!ed) return 'NO_EDITOR';
  ed.focus();
  document.execCommand('selectAll');
  const ok=document.execCommand('insertText', false, PROMPT);
  return JSON.stringify({ok, len: ed.innerText.length, tail: ed.innerText.slice(-80)});
})()
""".replace('PROMPT', payload)
    r=js(expr, timeout=60000)
    print('INSERT_RESULT', str(r)[:300])
    # check editor contains beginning
    txt=js("document.querySelector('div[role=\"textbox\"][aria-label=\"Enter a prompt for Gemini\"]').innerText")
    print('EDITOR_LEN', len(str(txt)), 'HEAD', str(txt)[:80].replace('\n',' '))
    if str(txt).strip()=='':
        raise RuntimeError('editor empty after insert')
    # click send
    r=js("(() => { const b=document.querySelector('button[aria-label=\"Send message\"]'); if(!b) return 'NO_SEND_BTN'; if(b.disabled) return 'SEND_DISABLED'; b.click(); return 'CLICKED'; })()")
    print('SEND', r)
    # poll until new response appears and stop button disappears
    deadline=time.time()+timeout
    last_text=''
    stable=0
    while time.time()<deadline:
        time.sleep(5)
        st=js("JSON.stringify({stop:document.querySelectorAll('button[aria-label=\"Stop response\"]').length, n:document.querySelectorAll('model-response').length, busy:document.querySelectorAll('[aria-busy=\"true\"]').length})", timeout=60000)
        try:
            d=json.loads(st) if isinstance(st,str) else st
        except Exception:
            d={'raw':str(st)}
        print('POLL', d)
        if d.get('n',0)>n_before and d.get('stop',0)==0:
            # wait a little more for text
            txt=js("document.querySelectorAll('model-response')[document.querySelectorAll('model-response').length-1].innerText")
            if len(str(txt))>0:
                if str(txt)==last_text:
                    stable+=1
                else:
                    stable=0
                    last_text=str(txt)
                if stable>=1:
                    break
        else:
            stable=0
    if not last_text:
        last_text=str(js("document.querySelectorAll('model-response')[document.querySelectorAll('model-response').length-1]?.innerText || ''"))
    if outpath:
        open(outpath,'w',encoding='utf-8').write(last_text)
        print('WROTE',outpath,len(last_text))
    else:
        print(last_text)
    return last_text

if __name__=='__main__':
    send_prompt_file(sys.argv[1], sys.argv[2] if len(sys.argv)>2 else None, int(sys.argv[3]) if len(sys.argv)>3 else 300)