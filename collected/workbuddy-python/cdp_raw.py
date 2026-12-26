import os,json,socket,base64,struct,sys
for k in ('http_proxy','https_proxy','HTTP_PROXY','HTTPS_PROXY'): os.environ.pop(k,None)
pf=os.path.expandvars(r'%LOCALAPPDATA%\Microsoft\Edge\User Data\DevToolsActivePort')
lines=[l.strip() for l in open(pf,encoding='utf-8').read().splitlines() if l.strip()]
path='/'+lines[1].lstrip('/')   # browser endpoint
s=socket.create_connection(('127.0.0.1',9411),timeout=15)
key=base64.b64encode(os.urandom(16)).decode()
s.sendall((f'GET {path} HTTP/1.1\r\nHost: 127.0.0.1:9411\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n').encode())
buf=b''
while b'\r\n\r\n' not in buf: buf+=s.recv(4096)
buf=buf.split(b'\r\n\r\n',1)[1]
def _read(n):
    global buf
    while len(buf)<n: buf+=s.recv(65536)
    out,buf=buf[:n],buf[n:]; return out
def send(m,p=None,session=None):
    msg={'id':1,'method':m,'params':p or {}}
    if session: msg['sessionId']=session
    d=json.dumps(msg).encode(); mask=os.urandom(4)
    h=bytes([0x81,0x80|126])+struct.pack('>H',len(d)) if len(d)>=126 else bytes([0x81,0x80|len(d)])
    s.sendall(h+mask+bytes(b^mask[i%4] for i,b in enumerate(d)))
    while True:
        b1,b2=_read(2); ln=b2&0x7f
        if ln==126: ln=struct.unpack('>H',_read(2))[0]
        elif ln==127: ln=struct.unpack('>Q',_read(8))[0]
        p=_read(ln)
        try: m2=json.loads(p.decode('utf-8','replace'))
        except: continue
        if m2.get('id')==1: return m2.get('result',m2)
cmd=sys.argv[1]
if cmd=='targets':
    for t in send('Target.getTargets')['targetInfos']:
        if t['type']=='page': print(t['targetId'],'|',(t.get('title') or '')[:50],'|',(t.get('url') or '')[:110])
elif cmd=='new':
    u=sys.argv[2] if len(sys.argv)>2 else 'about:blank'
    print(send('Target.createTarget',{'url':u,'background':True})['targetId'])
elif cmd=='close':
    print(send('Target.closeTarget',{'targetId':sys.argv[2]}))
elif cmd=='eval':
    sid=send('Target.attachToTarget',{'targetId':sys.argv[2],'flatten':True})['sessionId']
    print(json.dumps(send('Runtime.evaluate',{'expression':sys.argv[3],'returnByValue':True,'awaitPromise':True},sid),ensure_ascii=False)[:300000])
elif cmd=='click':
    sid=send('Target.attachToTarget',{'targetId':sys.argv[2],'flatten':True})['sessionId']
    x=float(sys.argv[3]); y=float(sys.argv[4])
    send('Input.dispatchMouseEvent',{'type':'mousePressed','x':x,'y':y,'button':'left','clickCount':1},sid)
    send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x,'y':y,'button':'left','clickCount':1},sid)
    print('clicked',x,y)
elif cmd=='bring':
    sid=send('Target.attachToTarget',{'targetId':sys.argv[2],'flatten':True})['sessionId']
    print(send('Page.bringToFront',{},sid))
elif cmd=='cmd':
    sid=send('Target.attachToTarget',{'targetId':sys.argv[2],'flatten':True})['sessionId']
    print(json.dumps(send(sys.argv[3],json.loads(sys.argv[4]) if len(sys.argv)>4 else {},sid),ensure_ascii=False)[:1500])
