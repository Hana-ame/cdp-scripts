#!/usr/bin/env python3
"""Local CDP daemon: reuse one authorized Edge debugging WebSocket over HTTP."""
import base64
import json
import os
import socket
import struct
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)

DEFAULT_PORT_FILE = os.path.join(
    os.environ.get("LOCALAPPDATA", os.path.expanduser("~")),
    "Microsoft", "Edge", "User Data", "DevToolsActivePort",
)
PORT_FILE = os.environ.get("CDP_DEVTOOLS_PORT_FILE", DEFAULT_PORT_FILE)
HTTP_PORT = int(os.environ.get("CDP_DAEMON_PORT", "9222"))
CONNECT_TIMEOUT = float(os.environ.get("CDP_CONNECT_TIMEOUT", "600"))


class WS:
    def __init__(self, ws_url, timeout=30):
        rest = ws_url.split("://", 1)[1]
        hostport, path = rest.split("/", 1)
        host, port = hostport.rsplit(":", 1) if ":" in hostport else (hostport, "80")
        self.s = socket.create_connection((host, int(port)), timeout=timeout)
        self.buf = b""
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            f"GET /{path} HTTP/1.1\r\n"
            f"Host: {host}:{port}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.s.sendall(req.encode())
        head = b""
        while b"\r\n\r\n" not in head:
            chunk = self.s.recv(4096)
            if not chunk:
                raise ConnectionError("handshake closed")
            head += chunk
        head, self.buf = head.split(b"\r\n\r\n", 1)
        status = head.split(b"\r\n")[0].decode("utf-8", "replace")
        if " 101 " not in status + " ":
            raise ConnectionError("handshake failed: " + head.decode("utf-8", "replace")[:300])

    def send_text(self, text):
        data = text.encode()
        n, mask = len(data), os.urandom(4)
        head = b"\x81"
        if n < 126:
            head += bytes([0x80 | n])
        elif n < 65536:
            head += bytes([0x80 | 126]) + struct.pack(">H", n)
        else:
            head += bytes([0x80 | 127]) + struct.pack(">Q", n)
        self.s.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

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
            fin, opcode, n = b1 & 0x80, b1 & 0x0F, b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._read(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(n)
            if opcode == 0x8:
                raise ConnectionError("close frame")
            if opcode in (0x9, 0xA):
                continue
            if opcode in (0x0, 0x1, 0x2):
                parts.append(payload)
                if fin:
                    return b"".join(parts).decode("utf-8", "replace")


class CDP:
    def __init__(self):
        self.lock = threading.RLock()
        self.ws = None
        self.id = 0
        self.session = None
        self.target = None
        self.state = "connecting"
        self.err = ""
        self.ready = threading.Event()
        threading.Thread(target=self._connect_loop, daemon=True).start()

    def _connect_loop(self):
        while True:
            if self.ws is not None:
                time.sleep(1)
                continue
            self.state, self.err = "connecting", ""
            try:
                lines = [l.strip() for l in open(PORT_FILE, encoding="utf-8").read().splitlines() if l.strip()]
                ws = WS(f"ws://127.0.0.1:{lines[0]}{lines[1]}", timeout=CONNECT_TIMEOUT)
                with self.lock:
                    self.ws, self.session, self.target = ws, None, None
                v = self.send("Browser.getVersion")
                self.state = "up"
                self.ready.set()
                print(f"[daemon] connected: {v.get('product')} @ port {lines[0]}", flush=True)
            except Exception as e:
                self.state, self.err = "down", f"{type(e).__name__}: {e}"
                self.ready.clear()
                print(f"[daemon] connect failed: {self.err}", flush=True)
                time.sleep(5)

    def drop(self, why):
        self.ready.clear()
        with self.lock:
            if self.ws is not None:
                try:
                    self.ws.s.close()
                except OSError:
                    pass
                self.ws = None
            self.state, self.err = "down", why
        print(f"[daemon] dropped: {why}", flush=True)

    def send(self, method, params=None, session=None):
        with self.lock:
            if self.ws is None:
                raise RuntimeError("not connected (waiting for browser approval)")
            self.id += 1
            msg = {"id": self.id, "method": method, "params": params or {}}
            if session:
                msg["sessionId"] = session
            try:
                self.ws.send_text(json.dumps(msg))
                while True:
                    m = json.loads(self.ws.recv_text())
                    if m.get("id") == self.id:
                        if "error" in m:
                            raise RuntimeError(f"{method} -> {m['error']}")
                        return m.get("result", {})
            except (ConnectionError, OSError, ValueError) as e:
                self.drop(f"{type(e).__name__}: {e}")
                raise

    def attach(self, target_id):
        self.target = target_id
        self.session = self.send("Target.attachToTarget", {"targetId": target_id, "flatten": True})["sessionId"]
        self.send("Page.enable", session=self.session)
        self.send("Runtime.enable", session=self.session)
        return self.session

    def use(self, target_id=None):
        if target_id:
            return self.attach(target_id)
        if not self.session:
            pages = [t for t in self.send("Target.getTargets")["targetInfos"] if t["type"] == "page"]
            self.attach(pages[0]["targetId"] if pages else self.send("Target.createTarget", {"url": "about:blank"})["targetId"])
        return self.session

    def wait_ready(self, timeout=30):
        s = self.use()
        end = time.time() + timeout
        while time.time() < end:
            try:
                r = self.send("Runtime.evaluate", {"expression": "document.readyState", "returnByValue": True}, session=s)
                if r["result"].get("value") == "complete":
                    return True
            except Exception:
                pass
            time.sleep(0.4)
        return False

    def meta(self):
        s = self.use()
        expr = ("JSON.stringify({url:location.href,title:document.title,"
                "chars:document.body?document.body.innerText.length:0,"
                "text:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,300):''})")
        v = self.send("Runtime.evaluate", {"expression": expr, "returnByValue": True}, session=s)["result"]["value"]
        return json.loads(v)

    def shot(self, path):
        data = self.send("Page.captureScreenshot", {"format": "png"}, session=self.use())["data"]
        with open(path, "wb") as f:
            f.write(base64.b64decode(data))
        return os.path.abspath(path)


cdp = CDP()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def _reply(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        try:
            if u.path != "/status" and not cdp.ready.wait(timeout=float(q.get("wait", 240))):
                return self._reply({"ok": False, "state": cdp.state, "error": "browser approval timeout: " + cdp.err}, 503)
            self._reply(self.route(u.path, q))
        except Exception as e:
            self._reply({"ok": False, "state": cdp.state, "error": f"{type(e).__name__}: {e}"}, 500)

    def route(self, path, q):
        if path == "/status":
            pages = []
            if cdp.ws is not None:
                try:
                    pages = [{"title": t.get("title"), "url": t.get("url")} for t in cdp.send("Target.getTargets")["targetInfos"] if t["type"] == "page"]
                except Exception:
                    pass
            return {"ok": cdp.state == "up", "state": cdp.state, "error": cdp.err, "current": cdp.target, "pages": pages}
        if path == "/targets":
            return {"ok": True, "targets": [{"id": t["targetId"], "title": t.get("title"), "url": t.get("url")} for t in cdp.send("Target.getTargets")["targetInfos"] if t["type"] == "page"]}
        if path == "/use":
            return {"ok": True, "session": cdp.use(q.get("target"))}
        if path in ("/open", "/nav"):
            url = q.get("url", "about:blank")
            if path == "/open":
                cdp.attach(cdp.send("Target.createTarget", {"url": "about:blank"})["targetId"])
            cdp.send("Page.navigate", {"url": url}, session=cdp.use())
            cdp.wait_ready()
            time.sleep(0.6)
            meta = cdp.meta()
            if q.get("shot"):
                meta["shot"] = cdp.shot(q["shot"])
            return {"ok": True, **meta}
        if path == "/js":
            r = cdp.send("Runtime.evaluate", {"expression": q.get("expr", "1"), "returnByValue": True, "awaitPromise": True}, session=cdp.use())["result"]
            return {"ok": True, "value": r.get("value"), "type": r.get("type"), "desc": r.get("description")}
        if path == "/shot":
            return {"ok": True, "path": cdp.shot(q.get("path") or "shot.png")}
        if path == "/cookies":
            cs = cdp.send("Storage.getCookies").get("cookies", [])
            dom = {}
            for c in cs:
                d = c["domain"].lstrip(".")
                dom[d] = dom.get(d, 0) + 1
            return {"ok": True, "total": len(cs), "domains": len(dom), "top": sorted(dom.items(), key=lambda x: -x[1])[:20]}
        if path == "/quit":
            threading.Thread(target=lambda: (time.sleep(0.2), os._exit(0)), daemon=True).start()
            return {"ok": True, "bye": True}
        return {"ok": False, "error": "unknown path"}


if __name__ == "__main__":
    print(f"[daemon] http://127.0.0.1:{HTTP_PORT} DevToolsActivePort={PORT_FILE}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", HTTP_PORT), Handler).serve_forever()
