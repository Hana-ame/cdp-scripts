# -*- coding: utf-8 -*-
"""最小 CDP WebSocket 客户端（Python 标准库实现，零依赖）。

可作为库导入 `WS` / `http_json`，也可直接运行列出并接管一个页面标签：
  CDP_BASE=http://127.0.0.1:9222 python cdp_ws.py [url] [shot.png]

环境变量：
  CDP_BASE  本地 CDP 端点，默认 http://127.0.0.1:9222
"""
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

BASE = os.environ.get("CDP_BASE", "http://127.0.0.1:9222").rstrip("/")
URL = sys.argv[1] if len(sys.argv) > 1 else ""
SHOT = sys.argv[2] if len(sys.argv) > 2 else "edge-shot.png"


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
        status = head.split(b"\r\n")[0].decode()
        if "101" not in status:
            raise RuntimeError("handshake failed: " + head.decode("utf-8", "replace")[:300])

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
            if opcode in (0x9, 0xA):
                continue
            if opcode in (0x1, 0x2, 0x0):
                parts.append(payload)
            if fin:
                return b"".join(parts).decode("utf-8", "replace")


def main():
    if __name__ != "__main__":
        return
    ver = http_json("/json/version")
    print("Browser:", ver.get("Browser"), "| protocol", ver.get("Protocol-Version"))
    pages = [t for t in http_json("/json/list") if t.get("type") == "page"]
    print("page targets:", len(pages))
    page = None
    if URL:
        try:
            req = urllib.request.Request(
                BASE + "/json/new?" + urllib.parse.quote(URL, safe=""), method="PUT",
                headers={"Host": "localhost"},
            )
            with urllib.request.urlopen(req, timeout=15) as r:
                page = json.loads(r.read().decode("utf-8"))
        except Exception as e:
            print("new tab failed, reusing existing:", e)
    if page is None:
        if not pages:
            raise SystemExit("no page target")
        page = next((p for p in pages if p["url"].startswith("http")), pages[0])
    print("attached:", page.get("title", "")[:50], "|", page.get("url", ""))
    ws = WS(page["webSocketDebuggerUrl"].replace("localhost", "127.0.0.1"))
    _id = [0]

    def send(method, params=None):
        _id[0] += 1
        i = _id[0]
        ws.send_text(json.dumps({"id": i, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(ws.recv_text())
            if msg.get("id") == i:
                if "error" in msg:
                    raise RuntimeError(f"{method} -> {msg['error']}")
                return msg.get("result", {})

    send("Page.enable")
    send("Runtime.enable")
    end = time.time() + 30
    while time.time() < end:
        try:
            st = send("Runtime.evaluate", {"expression": "document.readyState",
                                           "returnByValue": True})["result"].get("value")
            if st == "complete":
                break
        except Exception:
            pass
        time.sleep(0.4)
    time.sleep(1.5)
    info = json.loads(send("Runtime.evaluate", {
        "expression": "JSON.stringify({url:location.href,title:document.title,"
                      "chars:document.body?document.body.innerText.length:0,"
                      "text:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,180):''})",
        "returnByValue": True,
    })["result"]["value"])
    print("URL  :", info["url"])
    print("TITLE:", info["title"])
    print("TEXT :", info["text"])
    shot = send("Page.captureScreenshot", {"format": "png"})
    with open(SHOT, "wb") as f:
        f.write(base64.b64decode(shot["data"]))
    print("screenshot:", os.path.abspath(SHOT), f"({os.path.getsize(SHOT)} bytes)")


main()
