# -*- coding: utf-8 -*-
"""通过本地 CDP daemon 的页面级 WebSocket 与 Gemini 页面交互（Python，零依赖）。

用法：
  CDP_TARGET_ID=<page-target-id> python scripts/gemini-cdp-daemon.py status
  CDP_TARGET_ID=<page-target-id> python scripts/gemini-cdp-daemon.py eval "document.title"
  CDP_TARGET_ID=<page-target-id> python scripts/gemini-cdp-daemon.py send ./prompt.txt
  CDP_TARGET_ID=<page-target-id> python scripts/gemini-cdp-daemon.py wait "回复标记"
  python scripts/gemini-cdp-daemon.py targets   # 需要 CDP_BROWSER_WS 或标准 /json/version

环境变量：
  CDP_BASE        本地 CDP / daemon 地址，默认 http://127.0.0.1:9222
  CDP_TARGET_ID   页面 target id（status/eval/text/send/wait 必需）
  CDP_BROWSER_WS  浏览器级 WebSocket URL（targets 可选，缺省尝试 /json/version）
"""
import base64
import json
import os
import socket
import struct
import sys
import time
import urllib.request

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)

BASE = os.environ.get("CDP_BASE", "http://127.0.0.1:9222").rstrip("/")
TARGET = os.environ.get("CDP_TARGET_ID", "")


class WS:
    def __init__(self, ws_url, timeout=30):
        rest = ws_url.split("://", 1)[1]
        hostport, path = rest.split("/", 1)
        host, port = hostport.split(":")
        self.s = socket.create_connection((host, int(port)), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            f"GET /{path} HTTP/1.1\r\nHost: {host}:{port}\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.s.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.s.recv(4096)
        head, self.buf = buf.split(b"\r\n\r\n", 1)
        if "101" not in head.split(b"\r\n")[0].decode():
            raise RuntimeError("WS handshake failed: " + head.decode("utf-8", "replace")[:300])
        self._seq = 0

    def send_text(self, text):
        data = text.encode()
        hdr = b"\x81"
        n = len(data)
        mask = os.urandom(4)
        if n < 126:
            hdr += bytes([0x80 | n])
        elif n < 65536:
            hdr += bytes([0x80 | 126]) + struct.pack(">H", n)
        else:
            hdr += bytes([0x80 | 127]) + struct.pack(">Q", n)
        self.s.sendall(hdr + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def _read(self, n):
        while len(self.buf) < n:
            chunk = self.s.recv(65536)
            if not chunk:
                raise ConnectionError("connection closed")
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def recv_text(self):
        parts = []
        while True:
            b1, b2 = self._read(2)
            fin, opcode = b1 & 0x80, b1 & 0x0F
            ln = b2 & 0x7F
            if ln == 126:
                ln = struct.unpack(">H", self._read(2))[0]
            elif ln == 127:
                ln = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(ln)
            if opcode == 0x8:
                raise ConnectionError("close frame")
            if opcode in (0x1, 0x2, 0x0):
                parts.append(payload)
            if fin:
                return b"".join(parts).decode("utf-8", "replace")

    def call(self, method, params=None):
        self._seq += 1
        i = self._seq
        self.send_text(json.dumps({"id": i, "method": method, "params": params or {}}))
        while True:
            m = json.loads(self.recv_text())
            if m.get("id") == i:
                return m.get("result", {})


def page_ws():
    if not TARGET:
        raise SystemExit("CDP_TARGET_ID is required")
    hostport = BASE.split("://", 1)[1].rstrip("/")
    return WS(f"ws://{hostport}/devtools/page/{TARGET}")


def ev(ws, expr):
    r = ws.call("Runtime.evaluate", {"expression": expr, "returnByValue": True,
                                     "awaitPromise": True})
    if "exceptionDetails" in r:
        return "EXC:" + json.dumps(r["exceptionDetails"], ensure_ascii=False)[:300]
    return r.get("result", {}).get("value")


def send_msg(ws, path):
    text = open(path, encoding="utf-8").read()
    js = """(()=>{
      const ed=document.querySelector('div.ql-editor');
      if(!ed) return 'NO_EDITOR';
      ed.focus();
      const sel=window.getSelection(); const range=document.createRange();
      range.selectNodeContents(ed); sel.removeAllRanges(); sel.addRange(range);
      document.execCommand('delete', false, null);
      document.execCommand('insertText', false, %s);
      ed.dispatchEvent(new Event('input',{bubbles:true}));
      return 'FILLED:' + ed.innerText.length;
    })()""" % json.dumps(text, ensure_ascii=False)
    print(ev(ws, js))
    time.sleep(1.5)
    print("CLICK:", ev(ws, """(()=>{
      const b=Array.from(document.querySelectorAll('button'))
        .find(b=>/^发送|send/i.test(b.getAttribute('aria-label')||b.getAttribute('data-test-id')||'') && !b.disabled);
      if(!b) return 'NO_BTN';
      b.click(); return 'CLICKED';
    })()"""))
    time.sleep(2.0)
    print("SENT:", ev(ws, "document.body.innerText.includes(%s)" % json.dumps(text[:22], ensure_ascii=False)))


def wait_reply(ws, marker, max_wait=150):
    t0, last, stable = time.time(), "", 0
    while time.time() - t0 < max_wait:
        time.sleep(5)
        body = ev(ws, "document.body.innerText") or ""
        typing = ("Gemini 正在输入" in body) or ("正在深入思考" in body)
        if not typing and marker in body:
            i = body.rfind("Gemini 说")
            cand = body[i:] if i >= 0 else body[-3000:]
            if cand == last and len(cand) > 120:
                stable += 1
                if stable >= 2:
                    return cand
            else:
                stable = 0
                last = cand
        else:
            stable = 0
    return last or "(TIMEOUT)"


def list_targets():
    browser_ws = os.environ.get("CDP_BROWSER_WS", "")
    if not browser_ws:
        with urllib.request.urlopen(BASE + "/json/version", timeout=10) as r:
            browser_ws = json.loads(r.read().decode())["webSocketDebuggerUrl"]
    ws = WS(browser_ws)
    res = ws.call("Target.getTargets")
    for t in res.get("targetInfos", []):
        if t.get("type") == "page":
            print(t["targetId"], "|", t.get("title"), "|", t.get("url"))


cmd = sys.argv[1]
if cmd == "targets":
    list_targets()
    sys.exit(0)
ws = page_ws()
if cmd == "status":
    print(ev(ws, "JSON.stringify({url:location.href,title:document.title,len:document.body.innerText.length,editor:!!document.querySelector('div.ql-editor'),tail:document.body.innerText.slice(-300)})"))
elif cmd == "eval":
    print(ev(ws, sys.argv[2]))
elif cmd == "text":
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 3000
    print(ev(ws, f"document.body.innerText.slice(-{n})"))
elif cmd == "send":
    send_msg(ws, sys.argv[2])
elif cmd == "wait":
    print(wait_reply(ws, sys.argv[2]))
else:
    raise SystemExit("unknown command: " + cmd)
