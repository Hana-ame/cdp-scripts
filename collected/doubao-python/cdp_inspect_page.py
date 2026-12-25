#!/usr/bin/env python3
import base64, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp_raw_ws import WS

path = sys.argv[3] if len(sys.argv) > 3 else os.environ.get("CDP_PATH")
target_id = sys.argv[4] if len(sys.argv) > 4 else os.environ.get("CDP_TARGET")
shot_path = sys.argv[1] if len(sys.argv) > 1 else None
expr = sys.argv[2] if len(sys.argv) > 2 else "default"
if expr == "default":
    expr = "JSON.stringify({href:location.href,title:document.title,text:document.body?document.body.innerText:''})"
if not path or not target_id:
    raise SystemExit("set CDP_PATH and CDP_TARGET")
ws = WS(path)
sid = ws.call("Target.attachToTarget", {"targetId": target_id, "flatten": True})["sessionId"]
ws.call("Runtime.enable", session=sid)
ws.call("Page.enable", session=sid)
r = ws.call("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": True}, session=sid)
print(json.dumps(r, ensure_ascii=False)[:20000])
if shot_path:
    shot = ws.call("Page.captureScreenshot", {"format": "png"}, session=sid)
    with open(shot_path, "wb") as f:
        f.write(base64.b64decode(shot["data"]))
    print("SHOT", os.path.abspath(shot_path), os.path.getsize(shot_path))