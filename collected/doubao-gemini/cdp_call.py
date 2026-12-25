# -*- coding: utf-8 -*-
import sys, json, urllib.request, urllib.parse, os, time
BASE='http://127.0.0.1:9222'
TARGET='<TARGET_ID>'

def get(path):
    with urllib.request.urlopen(BASE+path, timeout=30) as r:
        return r.read().decode('utf-8','replace')

def post(path, data):
    req=urllib.request.Request(BASE+path, data=json.dumps(data).encode('utf-8'), headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read().decode('utf-8','replace')

def use(target=TARGET):
    return get('/use?target='+urllib.parse.quote(target))

def js(expr, timeout=90000):
    raw=post('/js', {'expr':expr, 'timeout':timeout})
    try:
        d=json.loads(raw)
        if isinstance(d,dict):
            for k in ('result','value','data'):
                if k in d:
                    return d[k]
            return d
    except Exception:
        return raw
    return raw

if __name__=='__main__':
    cmd=sys.argv[1]
    if cmd=='use':
        print(use(sys.argv[2] if len(sys.argv)>2 else TARGET))
    elif cmd=='js':
        expr=sys.argv[2]
        res=js(expr)
        print(res if isinstance(res,str) else json.dumps(res,ensure_ascii=False,indent=2))
    elif cmd=='jsfile':
        expr=open(sys.argv[2],encoding='utf-8').read()
        res=js(expr)
        out=sys.argv[3] if len(sys.argv)>3 else None
        s=res if isinstance(res,str) else json.dumps(res,ensure_ascii=False,indent=2)
        if out:
            open(out,'w',encoding='utf-8').write(s)
            print('WROTE',out,len(s))
        else:
            print(s)