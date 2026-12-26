# -*- coding: utf-8 -*-
"""Helper to drive Edge through the local edge-cdp-daemon on 127.0.0.1:9411."""
import base64
import json
import os
import socket
import struct
import sys
import time

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)

PORT = 9411


def _path():
    pf = os.path.join(os.environ["LOCALAPPDATA"], "Microsoft", "Edge", "User Data", "DevToolsActivePort")
    lines = [l.strip() for l in open(pf, encoding="utf-8").read().splitlines() if l.strip()]
    return "/" + lines[1].lstrip("/")


class Browser:
    def __init__(self):
        self.s = socket.create_connection(("127.0.0.1", PORT), timeout=30)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            f"GET {_path()} HTTP/1.1\r\nHost: 127.0.0.1:{PORT}\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
        ).encode()
        self.s.sendall(req)
        self.buf = b""
        while b"\r\n\r\n" not in self.buf:
            self.buf += self.s.recv(65536)
        head, self.buf = self.buf.split(b"\r\n\r\n", 1)
        if b" 101 " not in head.split(b"\r\n", 1)[0]:
            raise RuntimeError("websocket handshake failed: " + head.decode("utf-8", "replace"))
        self._id = 0
        self.events = []

    def _read(self, n):
        while len(self.buf) < n:
            self.buf += self.s.recv(65536)
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def send(self, method, params=None, session=None):
        self._id += 1
        mid = self._id
        msg = {"id": mid, "method": method, "params": params or {}}
        if session:
            msg["sessionId"] = session
        d = json.dumps(msg).encode()
        mask = os.urandom(4)
        if len(d) >= 65536:
            h = bytes([0x81, 0x80 | 127]) + struct.pack(">Q", len(d))
        elif len(d) >= 126:
            h = bytes([0x81, 0x80 | 126]) + struct.pack(">H", len(d))
        else:
            h = bytes([0x81, 0x80 | len(d)])
        self.s.sendall(h + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(d)))
        while True:
            b1, b2 = self._read(2)
            ln = b2 & 0x7F
            if ln == 126:
                ln = struct.unpack(">H", self._read(2))[0]
            elif ln == 127:
                ln = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(ln)
            if not (b1 & 0x0F) == 1:
                continue
            m = json.loads(payload.decode("utf-8", "replace"))
            if "method" in m and "id" not in m:
                self.events.append(m)
                continue
            if m.get("id") == mid:
                if "error" in m:
                    raise RuntimeError(f"{method} -> {m['error']}")
                return m.get("result", {})

    def targets(self):
        return self.send("Target.getTargets")["targetInfos"]

    def find(self, sub, kind="page"):
        for t in self.targets():
            if t["type"] != kind:
                continue
            if sub in (t.get("url") or "") or sub in (t.get("title") or "") or sub in t["targetId"]:
                return t
        raise SystemExit("target not found: " + sub)

    def attach(self, tid):
        return self.send("Target.attachToTarget", {"targetId": tid, "flatten": True})["sessionId"]

    def eval(self, session, expr, await_promise=True):
        r = self.send(
            "Runtime.evaluate",
            {"expression": expr, "returnByValue": True, "awaitPromise": await_promise, "userGesture": True},
            session=session,
        )
        if "exceptionDetails" in r:
            ed = r["exceptionDetails"]
            return {"exception": ed.get("text"), "desc": (ed.get("exception") or {}).get("description", "")[:800]}
        res = r.get("result", {})
        return {"type": res.get("type"), "value": res.get("value"), "desc": (res.get("description") or "")[:800]}

    def close(self):
        try:
            self.s.close()
        except Exception:
            pass


def main():
    b = Browser()
    cmd = sys.argv[1]
    if cmd == "targets":
        for t in b.targets():
            print(t["type"], "|", t["targetId"], "|", (t.get("title") or "")[:60], "|", (t.get("url") or "")[:120])
    elif cmd == "eval":
        # eval <targetSubstr> <js or @file> [contextId]
        t = b.find(sys.argv[2])
        s = b.attach(t["targetId"])
        js = sys.argv[3]
        if js.startswith("@"):
            js = open(js[1:], encoding="utf-8").read()
        ctx = sys.argv[4] if len(sys.argv) > 4 else None
        r = b.eval(s, js)
        print(json.dumps(r, ensure_ascii=False))
    elif cmd == "shot":
        t = b.find(sys.argv[2])
        s = b.attach(t["targetId"])
        r = b.send("Page.captureScreenshot", {"format": "png"}, session=s)
        out = sys.argv[3]
        open(out, "wb").write(base64.b64decode(r["data"]))
        print("saved", out, os.path.getsize(out))
    elif cmd == "nav":
        # nav <url>  -> opens new foreground tab
        r = b.send("Target.createTarget", {"url": sys.argv[2], "background": False})
        print(json.dumps(r))
    elif cmd == "newtab":
        r = b.send("Target.createTarget", {"url": "about:blank", "background": True})
        print(r["targetId"])
    elif cmd == "raw":
        t = b.find(sys.argv[2])
        s = b.attach(t["targetId"])
        print(json.dumps(b.send(sys.argv[3], json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}, session=s), ensure_ascii=False)[:4000])
    b.close()


if __name__ == "__main__":
    main()
