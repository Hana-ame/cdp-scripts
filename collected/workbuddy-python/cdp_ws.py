# -*- coding: utf-8 -*-
"""最小 CDP 客户端（自带 WebSocket 实现），接管 Edge 标签页、导航、截图。"""
import base64
import json
import os
import socket
import struct
import sys
import time
import urllib.parse
import urllib.request

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:9333"
URL = sys.argv[2] if len(sys.argv) > 2 else ""
SHOT = sys.argv[3] if len(sys.argv) > 3 else "edge-shot.png"


def http_json(path):
    req = urllib.request.Request(BASE + path, headers={"Host": "localhost"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read().decode("utf-8"))


class WS:
    def __init__(self, ws_url, timeout=30):
        rest = ws_url.split("://", 1)[1]
        hostport, path = rest.split("/", 1)
        if ":" in hostport:
            host, port = hostport.split(":")
        else:
            host, port = hostport, BASE.rsplit(":", 1)[1]
        port = int(port)
        self.s = socket.create_connection((host, port), timeout=timeout)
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
        status = head.split(b"\r\n")[0].decode()
        if "101" not in status:
            raise RuntimeError("握手失败: " + head.decode("utf-8", "replace")[:300])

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
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
        self.s.sendall(hdr + mask + masked)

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
            fin, opcode = b1 & 0x80, b1 & 0x0F
            ln = b2 & 0x7F
            if ln == 126:
                ln = struct.unpack(">H", self._read(2))[0]
            elif ln == 127:
                ln = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(ln)
            if opcode == 0x8:
                raise ConnectionError("收到关闭帧")
            if opcode in (0x9, 0xA):
                continue
            if opcode in (0x1, 0x2, 0x0):
                parts.append(payload)
            if fin:
                return b"".join(parts).decode("utf-8", "replace")


ver = http_json("/json/version")
print("Browser:", ver.get("Browser"), "| protocol", ver.get("Protocol-Version"))

pages = [t for t in http_json("/json/list") if t.get("type") == "page"]
print("当前页面标签数:", len(pages))

page = None
if URL:
    # 新建标签页，避免覆盖用户已有标签
    try:
        req = urllib.request.Request(
            BASE + "/json/new?" + urllib.parse.quote(URL, safe=""), method="PUT",
            headers={"Host": "localhost"},
        )
        with urllib.request.urlopen(req, timeout=15) as r:
            page = json.loads(r.read().decode("utf-8"))
        print("已新建标签页:", page.get("id"))
        time.sleep(1.0)
    except Exception as e:
        print("新建标签失败，改用现有标签:", e)

if page is None:
    if not pages:
        raise SystemExit("没有可用标签页")
    page = next((p for p in pages if p["url"].startswith("http")), pages[0])
    print("接管标签:", page.get("title", "")[:50], "|", page.get("url", ""))

ws = WS(page["webSocketDebuggerUrl"].replace("localhost", "127.0.0.1"))
_id = 0


def send(method, params=None):
    global _id
    _id += 1
    ws.send_text(json.dumps({"id": _id, "method": method, "params": params or {}}))
    while True:
        msg = json.loads(ws.recv_text())
        if msg.get("id") == _id:
            if "error" in msg:
                raise RuntimeError(f"{method} -> {msg['error']}")
            return msg.get("result", {})


send("Page.enable")
send("Runtime.enable")

if URL:
    print("导航到:", URL)
    send("Page.navigate", {"url": URL})

end = time.time() + 30
while time.time() < end:
    try:
        st = send(
            "Runtime.evaluate", {"expression": "document.readyState", "returnByValue": True}
        )["result"].get("value")
        if st == "complete":
            break
    except Exception:
        pass
    time.sleep(0.4)
time.sleep(1.5)

info = json.loads(
    send(
        "Runtime.evaluate",
        {
            "expression": "JSON.stringify({url:location.href,title:document.title,"
            "chars:document.body?document.body.innerText.length:0,"
            "text:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,180):''})",
            "returnByValue": True,
        },
    )["result"]["value"]
)
print("URL  :", info["url"])
print("TITLE:", info["title"])
print("TEXT :", info["text"])

shot = send("Page.captureScreenshot", {"format": "png"})
with open(SHOT, "wb") as f:
    f.write(base64.b64decode(shot["data"]))
print("截图 :", os.path.abspath(SHOT), f"({os.path.getsize(SHOT)} bytes)")
