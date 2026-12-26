# -*- coding: utf-8 -*-
"""经 edge://inspect 通道（DevToolsActivePort）驱动日常 Edge：开新标签、导航、截屏、核对 cookie。"""
import base64
import json
import os
import sys

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "cdp_ws.py"), encoding="utf-8").read()
start, end = src.index("class WS:"), src.index('ver = http_json("/json/version")')
ns = {"base64": base64, "os": os, "socket": __import__("socket"),
      "struct": __import__("struct"), "BASE": "http://127.0.0.1:9222"}
exec(src[start:end], ns)
WS = ns["WS"]

URL = sys.argv[1] if len(sys.argv) > 1 else "https://www.example.com"
SHOT = sys.argv[2] if len(sys.argv) > 2 else "edge-live.png"

port_file = os.path.join(os.environ["LOCALAPPDATA"], "Microsoft", "Edge", "User Data",
                         "DevToolsActivePort")
port, path = [l.strip() for l in open(port_file, encoding="utf-8").read().splitlines() if l.strip()][:2]
print("DevToolsActivePort:", port, path)
ws = WS(f"ws://127.0.0.1:{port}{path}")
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


ver = send("Browser.getVersion")
print("Browser:", ver.get("product"))

info = send("Target.getTargets")["targetInfos"]
pages = [t for t in info if t["type"] == "page"]
print(f"该实例现有 {len(pages)} 个页面：")
for t in pages[:10]:
    print("   -", (t.get("title") or "")[:44], "|", (t.get("url") or "")[:64])

cookies = send("Storage.getCookies").get("cookies", [])
dom = {}
for c in cookies:
    d = c["domain"].lstrip(".")
    dom[d] = dom.get(d, 0) + 1
print(f"\n>>> Cookie 合计 {len(cookies)} 条，{len(dom)} 个域名")
for d, n in sorted(dom.items(), key=lambda x: -x[1])[:15]:
    print(f"    {d} ({n})")

new = send("Target.createTarget", {"url": URL})
tid = new["targetId"]
session = send("Target.attachToTarget", {"targetId": tid, "flatten": True})["sessionId"]
send("Page.enable", session=session)
send("Runtime.enable", session=session)

import time
end = time.time() + 30
while time.time() < end:
    try:
        r = send("Runtime.evaluate", {"expression": "document.readyState", "returnByValue": True},
                 session=session)
        if r.get("result", {}).get("value") == "complete":
            break
    except Exception:
        pass
    time.sleep(0.5)
time.sleep(1.2)

meta = json.loads(send(
    "Runtime.evaluate",
    {"expression": "JSON.stringify({url:location.href,title:document.title,"
     "chars:document.body?document.body.innerText.length:0,"
     "text:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,160):''})",
     "returnByValue": True}, session=session)["result"]["value"])
print("\n已打开新标签:", meta["url"])
print("标题:", meta["title"])
print("正文:", meta["text"])

shot = send("Page.captureScreenshot", {"format": "png"}, session=session)
open(SHOT, "wb").write(base64.b64decode(shot["data"]))
print("截图:", os.path.abspath(SHOT), f"({os.path.getsize(SHOT)} bytes)")
