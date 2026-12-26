import os,json,socket,base64,struct,sys
for k in ('http_proxy','https_proxy','HTTP_PROXY','HTTPS_PROXY'): os.environ.pop(k,None)
pf=os.path.expandvars(r'%LOCALAPPDATA%\Microsoft\Edge\User Data\DevToolsActivePort')
lines=[l.strip() for l in open(pf,encoding='utf-8').read().splitlines() if l.strip()]
path='/'+lines[1].lstrip('/')
s=socket.create_connection(('127.0.0.1',9411),timeout=10)
key=base64.b64encode(os.urandom(16)).decode()
s.sendall((f'GET {path} HTTP/1.1\r\nHost: 127.0.0.1:9411\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n').encode())
buf=b''
while b'\r\n\r\n' not in buf: buf+=s.recv(4096)
buf=buf.split(b'\r\n\r\n',1)[1]
def _read(n):
    global buf
    while len(buf)<n: buf+=s.recv(65536)
    out,buf=buf[:n],buf[n:]; return out
def send(m,p=None):
    d=json.dumps({'id':1,'method':m,'params':p or {}}).encode(); mask=os.urandom(4)
    h=bytes([0x81,0x80|126])+struct.pack('>H',len(d)) if len(d)>=126 else bytes([0x81,0x80|len(d)])
    s.sendall(h+mask+bytes(b^mask[i%4] for i,b in enumerate(d)))
    while True:
        b1,b2=_read(2); ln=b2&0x7f
        if ln==126: ln=struct.unpack('>H',_read(2))[0]
        elif ln==127: ln=struct.unpack('>Q',_read(8))[0]
        p=_read(ln)
        m=json.loads(p.decode('utf-8','replace'))
        if m.get('id')==1: return m.get('result',m)
if sys.argv[1]=='new':
    r=send('Target.createTarget',{'url':'about:blank','background':True})
    print(r['targetId'])
elif sys.argv[1]=='close':
    print(send('Target.closeTarget',{'targetId':sys.argv[2]}))
