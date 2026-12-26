# -*- coding: utf-8 -*-
"""通过 edge-cdp-daemon (v0.3.0 标准 CDP 代理) 新建标签、导航、执行 JS、截图。
用法: python play_cdp.py <url> [out.png]
"""
import base64
import json
import os
import socket
import struct
import sys
import time

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)

PORT = int(os.environ.get("CDP_DAEMON_PORT", "9411"))
URL = sys.argv[1] if len(sys.argv) > 1 else "https://example.com"
SHOT = sys.argv[2] if len(sys.argv) > 2 else ""

port_file = os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\Edge\User Data\DevToolsActivePort")
lines = [l.strip() for l in open(port_file, encoding="utf-8").read().splitlines() if l.strip()]
path = "/" + lines[1].lstrip("/")


class WS:
    def __init__(self, host, port, path, timeout=30):
        self.s = socket.create_connection((host, port), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((
            f"GET {path} HTTP/1.1\r\nHost: {host}:{port}\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        ).encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self.s.recv(4096)
            if not chunk:
                raise ConnectionError("握手期间连接关闭")
            buf += chunk
        head, self.buf = buf.split(b"\r\n\r\n", 1)
        status = head.split(b"\r\n")[0].decode("utf-8", "replace")
        if " 101 " not in status + " ":
            raise RuntimeError("握手失败: " + status)

    def send_text(self, text):
        data = text.encode()
        mask = os.urandom(4)
        n = len(data)
        if n < 126:
            hdr = bytes([0x81, 0x80 | n])
        elif n < 65536:
            hdr = bytes([0x81, 0x80 | 126]) + struct.pack(">H", n)
        else:
            hdr = bytes([0x81, 0x80 | 127]) + struct.pack(">Q", n)
        self.s.sendall(hdr + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def _read(self, n):
        while len(self.buf) < n:
            chunk = self.s.recv(65536)
            if not chunk:
                raise ConnectionError("连接被关闭")
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def recv_text(self):
        parts = []
        while True:
            b1, b2 = self._read(2)
            fin, opcode, ln = b1 & 0x80, b1 & 0x0F, b2 & 0x7F
            if ln == 126:
                ln = struct.unpack(">H", self._read(2))[0]
            elif ln == 127:
                ln = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(ln)
            if opcode == 0x8:
                raise ConnectionError("收到关闭帧")
            if opcode in (0x9, 0xA):
                continue
            if opcode in (0x0, 0x1, 0x2):
                parts.append(payload)
            if fin:
                return b"".join(parts).decode("utf-8", "replace")


ws = WS("127.0.0.1", PORT, path)
_id = 0


def send(method, params=None, session=None):
    global _id
    _id += 1
    msg = {"id": _id, "method": method, "params": params or {}}
    if session:
        msg["sessionId"] = session
    ws.send_text(json.dumps(msg))
    while True:
        m = json.loads(ws.recv_text())
        if m.get("id") == _id:
            if "error" in m:
                raise RuntimeError(f"{method} -> {m['error']}")
            return m.get("result", {})


def eval_js(expr, session, await_promise=False):
    r = send("Runtime.evaluate",
             {"expression": expr, "returnByValue": True, "awaitPromise": await_promise},
             session=session)["result"]
    return r.get("value")


ver = send("Browser.getVersion")
print("Browser:", ver.get("product"), "|", ver.get("jsVersion"))

tid = send("Target.createTarget", {"url": URL, "background": True})["targetId"]
sid = send("Target.attachToTarget", {"targetId": tid, "flatten": True})["sessionId"]
send("Page.enable", session=sid)
send("Runtime.enable", session=sid)

end = time.time() + 35
while time.time() < end:
    try:
        if eval_js("document.readyState", sid) == "complete" and eval_js("location.href", sid) != "about:blank":
            break
    except Exception:
        pass
    time.sleep(0.5)
time.sleep(2.0)

info = json.loads(eval_js(
    "JSON.stringify({url:location.href,title:document.title,"
    "text:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,400):''})", sid))
print("URL  :", info["url"])
print("TITLE:", info["title"])
print("TEXT :", info["text"])

if SHOT:
    data = send("Page.captureScreenshot", {"format": "png"}, session=sid)["data"]
    with open(SHOT, "wb") as f:
        f.write(base64.b64decode(data))
    print("SHOT :", os.path.abspath(SHOT), os.path.getsize(SHOT), "bytes")
print("targetId:", tid)
