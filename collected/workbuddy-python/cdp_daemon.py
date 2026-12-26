# -*- coding: utf-8 -*-
"""常驻 CDP 守护进程：与 Edge 保持**一条**长连接（只需确认一次），
之后所有命令通过本地 HTTP(9411) 复用这条连接，不再触发确认。

GET /status                 连接状态（不阻塞）
GET /targets                列出页面
GET /open?url=..&shot=f.png 新开标签 + 等待加载 + 可选截图
GET /nav?url=..&shot=f.png  当前标签导航
GET /js?expr=..             当前标签执行 JS
GET /shot?path=f.png        当前标签截图
GET /cookies                浏览器 cookie 统计
GET /quit                   退出守护进程
"""
import base64
import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "cdp_ws.py"), encoding="utf-8").read()
start, end = src.index("class WS:"), src.index('ver = http_json("/json/version")')
ns = {"base64": base64, "os": os, "socket": __import__("socket"),
      "struct": __import__("struct"), "BASE": "http://127.0.0.1:9222"}
exec(src[start:end], ns)
WS = ns["WS"]

PORT_FILE = os.path.join(os.environ["LOCALAPPDATA"], "Microsoft", "Edge", "User Data",
                         "DevToolsActivePort")
HTTP_PORT = int(os.environ.get("CDP_DAEMON_PORT", "9411"))
CONNECT_TIMEOUT = 600          # 留足时间让你点确认


class CDP:
    def __init__(self):
        self.lock = threading.RLock()
        self.ws = None
        self.id = 0
        self.session = None
        self.target = None
        self.state = "connecting"
        self.err = ""
        self.up = threading.Event()
        threading.Thread(target=self._connect_loop, daemon=True).start()

    def _connect_loop(self):
        while True:
            if self.ws is None:
                self.state, self.err = "connecting", ""
                try:
                    lines = [l.strip() for l in
                             open(PORT_FILE, encoding="utf-8").read().splitlines() if l.strip()]
                    ws = WS(f"ws://127.0.0.1:{lines[0]}{lines[1]}", timeout=CONNECT_TIMEOUT)
                    with self.lock:
                        self.ws, self.session, self.target = ws, None, None
                        self.up.set()
                        v = self.send("Browser.getVersion")
                    self.state = "up"
                    print(f"[daemon] connected {v.get('product')} port={lines[0]}", flush=True)
                except Exception as e:
                    self.state, self.err = "down", f"{type(e).__name__}: {e}"
                    self.up.clear()
                    print(f"[daemon] connect failed: {self.err}", flush=True)
                    time.sleep(5)
            else:
                time.sleep(1)

    def drop(self, why):
        self.up.clear()
        with self.lock:
            if self.ws is not None:
                try:
                    self.ws.s.close()
                except Exception:
                    pass
            self.ws = None
            self.state, self.err = "down", why
        print(f"[daemon] dropped: {why}", flush=True)

    def send(self, method, params=None, session=None):
        with self.lock:
            if self.ws is None:
                raise RuntimeError("尚未连接到 Edge（等待你点一次确认）")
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
        self.session = self.send("Target.attachToTarget",
                                 {"targetId": target_id, "flatten": True})["sessionId"]
        self.send("Page.enable", session=self.session)
        self.send("Runtime.enable", session=self.session)
        return self.session

    def cur_session(self):
        if not self.session:
            pages = [t for t in self.send("Target.getTargets")["targetInfos"] if t["type"] == "page"]
            if not pages:
                self.attach(self.send("Target.createTarget", {"url": "about:blank"})["targetId"])
            else:
                self.attach(pages[0]["targetId"])
        return self.session

    def wait_ready(self, timeout=30):
        s = self.cur_session()
        end = time.time() + timeout
        while time.time() < end:
            try:
                st = self.send("Runtime.evaluate",
                               {"expression": "document.readyState", "returnByValue": True},
                               session=s)["result"].get("value")
                if st == "complete":
                    return True
            except Exception:
                pass
            time.sleep(0.4)
        return False

    def page_meta(self):
        s = self.cur_session()
        expr = ("JSON.stringify({url:location.href,title:document.title,"
                "chars:document.body?document.body.innerText.length:0,"
                "text:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,300):''})")
        return json.loads(self.send("Runtime.evaluate",
                                    {"expression": expr, "returnByValue": True},
                                    session=s)["result"]["value"])

    def screenshot(self, path):
        data = self.send("Page.captureScreenshot", {"format": "png"},
                         session=self.cur_session())["data"]
        with open(path, "wb") as f:
            f.write(base64.b64decode(data))
        return os.path.abspath(path)


cdp = CDP()


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def reply(self, obj, code=200):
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
            if u.path != "/status":
                if not cdp.up.wait(timeout=float(q.get("wait", 240))):
                    return self.reply({"ok": False, "state": cdp.state,
                                       "error": "等待 Edge 确认超时：" + cdp.err}, 503)
            self.reply(self.route(u.path, q))
        except Exception as e:
            self.reply({"ok": False, "state": cdp.state,
                        "error": f"{type(e).__name__}: {e}"}, 500)

    def route(self, path, q):
        if path == "/status":
            pages = []
            if cdp.ws is not None:
                try:
                    pages = [t for t in cdp.send("Target.getTargets")["targetInfos"]
                             if t["type"] == "page"]
                except Exception:
                    pass
            return {"ok": cdp.state == "up", "state": cdp.state, "error": cdp.err,
                    "current": cdp.target,
                    "pages": [{"title": t.get("title"), "url": t.get("url")} for t in pages]}
        if path == "/targets":
            return {"ok": True, "targets": [{"id": t["targetId"], "title": t.get("title"),
                                             "url": t.get("url")}
                                            for t in cdp.send("Target.getTargets")["targetInfos"]
                                            if t["type"] == "page"]}
        if path == "/open":
            tid = cdp.send("Target.createTarget", {"url": q.get("url", "about:blank")})["targetId"]
            cdp.attach(tid)
            cdp.wait_ready()
            time.sleep(0.8)
            meta = cdp.page_meta()
            if q.get("shot"):
                meta["shot"] = cdp.screenshot(q["shot"])
            return {"ok": True, **meta}
        if path == "/nav":
            cdp.send("Page.navigate", {"url": q.get("url", "about:blank")},
                     session=cdp.cur_session())
            cdp.wait_ready()
            time.sleep(0.6)
            meta = cdp.page_meta()
            if q.get("shot"):
                meta["shot"] = cdp.screenshot(q["shot"])
            return {"ok": True, **meta}
        if path == "/js":
            r = cdp.send("Runtime.evaluate",
                         {"expression": q.get("expr", "1"), "returnByValue": True,
                          "awaitPromise": True}, session=cdp.cur_session())["result"]
            return {"ok": True, "value": r.get("value"), "type": r.get("type"),
                    "desc": r.get("description")}
        if path == "/shot":
            return {"ok": True, "path": cdp.screenshot(q.get("path") or "shot.png")}
        if path == "/cookies":
            cs = cdp.send("Storage.getCookies").get("cookies", [])
            dom = {}
            for c in cs:
                d = c["domain"].lstrip(".")
                dom[d] = dom.get(d, 0) + 1
            return {"ok": True, "total": len(cs), "domains": len(dom),
                    "top": sorted(dom.items(), key=lambda x: -x[1])[:15]}
        if path == "/quit":
            threading.Thread(target=lambda: (time.sleep(0.2), os._exit(0)), daemon=True).start()
            return {"ok": True, "bye": True}
        return {"ok": False, "error": "unknown path"}


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", HTTP_PORT), H)
    print(f"[daemon] http://127.0.0.1:{HTTP_PORT} 启动，正在连 Edge…", flush=True)
    srv.serve_forever()
