import os,json,socket,base64,struct,sys,time
for k in ('http_proxy','https_proxy','HTTP_PROXY','HTTPS_PROXY'): os.environ.pop(k,None)
pf=os.path.expandvars(r'%LOCALAPPDATA%\Microsoft\Edge\User Data\DevToolsActivePort')
lines=[l.strip() for l in open(pf,encoding='utf-8').read().splitlines() if l.strip()]
path='/'+lines[1].lstrip('/')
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
def recv_msg(timeout=5):
    s.settimeout(timeout)
    b1,b2=_read(2); ln=b2&0x7f
    if ln==126: ln=struct.unpack('>H',_read(2))[0]
    elif ln==127: ln=struct.unpack('>Q',_read(8))[0]
    p=_read(ln)
    try: return json.loads(p.decode('utf-8','replace'))
    except: return None
mid=0
def send(m,p=None,session=None):
    global mid
    mid+=1; myid=mid
    msg={'id':myid,'method':m,'params':p or {}}
    if session: msg['sessionId']=session
    d=json.dumps(msg).encode(); mask=os.urandom(4)
    h=bytes([0x81,0x80|126])+struct.pack('>H',len(d)) if len(d)>=126 else bytes([0x81,0x80|len(d)])
    s.sendall(h+mask+bytes(b^mask[i%4] for i,b in enumerate(d)))
    while True:
        m2=recv_msg(15)
        if m2 and m2.get('id')==myid: return m2.get('result',m2)
tid=sys.argv[1]
sid=send('Target.attachToTarget',{'targetId':tid,'flatten':True})['sessionId']
send('Network.enable',{},sid)
pend={}
end=time.time()+float(sys.argv[2] if len(sys.argv)>2 else 10)
while time.time()<end:
    try: m=recv_msg(1)
    except Exception: continue
    if not m: continue
    meth=m.get('method',''); p=m.get('params',{}); rid=p.get('requestId')
    if meth=='Network.requestWillBeSent':
        r=p.get('request',{}); pend[rid]={'u':r.get('url','')[:140],'m':r.get('method'),'t':time.time()}
    elif meth=='Network.responseReceived':
        pend.pop(rid,None)
    elif meth=='Network.loadingFinished':
        pend.pop(rid,None)
    elif meth=='Network.loadingFailed':
        print('FAIL',p.get('errorText'),p.get('blockedReason'),(pend.pop(rid,{}) or {}).get('u'))
    elif meth=='Network.webSocketFrameError':
        print('WSERR',str(p)[:200])
for rid,d in pend.items(): print('PENDING',d['m'],d['u'])
