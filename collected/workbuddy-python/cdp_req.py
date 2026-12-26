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
tid=sys.argv[1]; js=sys.argv[2] if len(sys.argv)>2 else ''; dur=float(sys.argv[3]) if len(sys.argv)>3 else 15
sid=send('Target.attachToTarget',{'targetId':tid,'flatten':True})['sessionId']
send('Network.enable',{},sid)
if js:
    # fire eval in a thread-like manner: send raw without waiting by using separate id handling; simpler send then ignore responses until id matches
    import threading
    def ev():
        time.sleep(0.5); send('Runtime.evaluate',{'expression':js},sid)
    threading.Thread(target=ev,daemon=True).start()
end=time.time()+dur
while time.time()<end:
    try: m=recv_msg(1)
    except Exception: continue
    if not m: continue
    if m.get('method')=='Network.requestWillBeSent':
        p=m['params']; r=p['request']; u=r.get('url','')
        if 'graphql' in u or '/api/v4/' in u:
            print('REQ',r.get('method'),u[:120])
            print('HDR',json.dumps(r.get('headers',{}),ensure_ascii=False)[:1500])
            if r.get('postData'): print('POST',r['postData'][:1200])
    elif m.get('method')=='Network.responseReceived':
        p=m['params']; r=p.get('response',{}); u=r.get('url','')
        if 'graphql' in u or '/api/v4/' in u: print('RESP',r.get('status'),u[:100])
