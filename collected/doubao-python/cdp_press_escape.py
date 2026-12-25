#!/usr/bin/env python3
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp_raw_ws import WS

path = sys.argv[1]
target_id = sys.argv[2]
ws = WS(path)
sid = ws.call("Target.attachToTarget", {"targetId": target_id, "flatten": True})["sessionId"]
# click page title area to dismiss Element UI dropdowns
ws.call("Runtime.evaluate", {"expression": "document.querySelector('.box-header-tit') && document.querySelector('.box-header-tit').click(); document.activeElement && document.activeElement.blur(); 'ok'", "returnByValue": True}, session=sid)
for _ in range(3):
    ws.call("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27, "nativeVirtualKeyCode": 27}, session=sid)
    ws.call("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27, "nativeVirtualKeyCode": 27}, session=sid)
print("escape-sent")