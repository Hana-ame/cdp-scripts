# -*- coding: utf-8 -*-
"""连到带 --remote-debugging-port 启动的 Edge，读取目标标签页、等待加载并截图。"""
import base64
import json
import os
import sys
import time
import urllib.request

for _k in ("http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
    os.environ.pop(_k, None)
os.environ["NO_PROXY"] = "*"
os.environ["no_proxy"] = "*"

import websocket  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:9333"
SHOT = sys.argv[2] if len(sys.argv) > 2 else "edge-shot.png"


def http_json(path):
    req = urllib.request.Request(BASE + path, headers={"Host": "localhost"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read().decode("utf-8"))


ver = http_json("/json/version")
print("Browser:", ver.get("Browser"), "| protocol", ver.get("Protocol-Version"))
print("User-Agent:", ver.get("User-Agent", "")[:80])

targets = http_json("/json/list")
pages = [t for t in targets if t.get("type") == "page" and t.get("webSocketDebuggerUrl")]
print("页面标签数:", len(pages))

if not pages:
    raise SystemExit("没有可用的页面标签")

# 优先取非 about:blank / 非 devtools 的标签
page = next(
    (p for p in pages if p["url"].startswith("http") and "devtools" not in p["url"]), pages[0]
)
print("接管标签:", page.get("title", "")[:50], "|", page.get("url", "")[:80])

ws_url = page["webSocketDebuggerUrl"].replace("localhost", "127.0.0.1")
ws = websocket.create_connection(ws_url, timeout=30, suppress_origin=True)
_id = 0


def send(method, params=None):
    global _id
    _id += 1
    ws.send(json.dumps({"id": _id, "method": method, "params": params or {}}))
    while True:
        msg = json.loads(ws.recv())
        if msg.get("id") == _id:
            if "error" in msg:
                raise RuntimeError(f"{method} -> {msg['error']}")
            return msg.get("result", {})


send("Page.enable")
send("Runtime.enable")


def wait_complete(timeout=25):
    end = time.time() + timeout
    while time.time() < end:
        try:
            r = send(
                "Runtime.evaluate",
                {"expression": "document.readyState", "returnByValue": True},
            )
            if r.get("result", {}).get("value") == "complete" and send(
                "Runtime.evaluate",
                {"expression": "!!document.body", "returnByValue": True},
            ).get("result", {}).get("value"):
                return True
        except Exception:
            pass
        time.sleep(0.5)
    return False


wait_complete()
time.sleep(1.5)

info = json.loads(
    send(
        "Runtime.evaluate",
        {
            "expression": "JSON.stringify({url:location.href,title:document.title,"
            "chars:document.body?document.body.innerText.length:0,"
            "text:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,160):''})",
            "returnByValue": True,
        },
    )["result"]["value"]
)
print("URL :", info["url"])
print("TITLE:", info["title"])
print("TEXT:", info["text"])

shot = send("Page.captureScreenshot", {"format": "png"})
with open(SHOT, "wb") as f:
    f.write(base64.b64decode(shot["data"]))
print("截图:", os.path.abspath(SHOT), f"({os.path.getsize(SHOT)} bytes)")
ws.close()
