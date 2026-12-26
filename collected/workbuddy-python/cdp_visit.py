# -*- coding: utf-8 -*-
"""通过 CDP 接管正在运行的 Edge（edge://inspect 远程调试模式）并访问一个网页。"""
import base64
import json
import os
import sys
import time

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)
os.environ["NO_PROXY"] = "*"
os.environ["no_proxy"] = "*"

import websocket  # noqa: E402

PORT_FILE = os.path.join(
    os.environ["LOCALAPPDATA"], "Microsoft", "Edge", "User Data", "DevToolsActivePort"
)
URL = sys.argv[1] if len(sys.argv) > 1 else "https://www.bing.com"
SHOT = sys.argv[2] if len(sys.argv) > 2 else "shot.png"

with open(PORT_FILE, "r", encoding="utf-8") as f:
    lines = [l.strip() for l in f.read().splitlines() if l.strip()]
port, ws_path = lines[0], lines[1]
ws_url = f"ws://127.0.0.1:{port}{ws_path}"
print("WS:", ws_url)

ws = websocket.create_connection(ws_url, timeout=30, suppress_origin=True)
_id = 0


def send(method, params=None, session=None):
    global _id
    _id += 1
    msg = {"id": _id, "method": method, "params": params or {}}
    if session:
        msg["sessionId"] = session
    ws.send(json.dumps(msg))
    while True:
        data = json.loads(ws.recv())
        if data.get("id") == _id:
            if "error" in data:
                raise RuntimeError(f"{method} -> {data['error']}")
            return data.get("result", {})


ver = send("Browser.getVersion")
print("Browser:", ver.get("product"), "| protocol", ver.get("protocolVersion"))

targets = send("Target.getTargets")["targetInfos"]
pages = [t for t in targets if t["type"] == "page"]
print("现有页面标签数:", len(pages))
for t in pages[:5]:
    print("  -", t.get("title")[:40], "|", t.get("url")[:60])

if pages:
    tid = pages[0]["targetId"]
    session = send("Target.attachToTarget", {"targetId": tid, "flatten": True})["sessionId"]
    print("已接管现有标签页")
else:
    tid = send("Target.createTarget", {"url": "about:blank"})["targetId"]
    session = send("Target.attachToTarget", {"targetId": tid, "flatten": True})["sessionId"]
    print("已新建标签页")

send("Page.enable", session=session)
send("Runtime.enable", session=session)

send("Page.navigate", {"url": URL}, session=session)


def wait_load(timeout=25):
    end = time.time() + timeout
    while time.time() < end:
        try:
            r = send(
                "Runtime.evaluate",
                {"expression": "document.readyState", "returnByValue": True},
                session=session,
            )
            if r.get("result", {}).get("value") == "complete":
                return True
        except Exception:
            pass
        time.sleep(0.5)
    return False


wait_load()
time.sleep(1.2)

info = send(
    "Runtime.evaluate",
    {
        "expression": "JSON.stringify({u:location.href,t:document.title,"
        "h:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,200):''})",
        "returnByValue": True,
    },
    session=session,
)["result"]["value"]
print("页面信息:", info)

shot = send(
    "Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False}, session=session
)
with open(SHOT, "wb") as f:
    f.write(base64.b64decode(shot["data"]))
print("截图已保存:", os.path.abspath(SHOT))
ws.close()
