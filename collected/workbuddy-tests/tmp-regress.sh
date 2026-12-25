#!/usr/bin/env bash
cd "C:/Users/<user>/WorkBuddy/2026-12-03-02-03-04/_extract/edge-cdp-daemon/edge-cdp-daemon" || exit 1
mkdir -p tests/tmp
printf '9987\n/devtools/browser/mock-uuid\n' > tests/tmp/DevToolsActivePort
rm -f /tmp/mock_cdp2.log /tmp/cdp_node2.log /tmp/cdp_py2.log

python tests/mock_cdp.py 9987 >/tmp/mock_cdp2.log 2>&1 &
MOCK=$!
sleep 1

CDP_DEVTOOLS_PORT_FILE=tests/tmp/DevToolsActivePort node node/cdp-daemon.mjs --port 9482 >/tmp/cdp_node2.log 2>&1 &
NPID=$!
CDP_DEVTOOLS_PORT_FILE=tests/tmp/DevToolsActivePort python python/cdp_daemon.py --port 9481 >/tmp/cdp_py2.log 2>&1 &
PPID2=$!
sleep 2

for pair in node:9482 py:9481; do
  name=${pair%%:*}
  p=${pair##*:}
  echo "===== $name (:$p) ====="
  echo "status : $(curl -s --noproxy '*' "http://127.0.0.1:$p/status" | head -c 100)"
  echo "open   : $(curl -s --noproxy '*' "http://127.0.0.1:$p/open?url=https://second.test" | head -c 160)"
  echo "close  : $(curl -s --noproxy '*' "http://127.0.0.1:$p/js?expr=__close__" | head -c 100)"
  echo "shot   : $(curl -s --noproxy '*' --max-time 10 "http://127.0.0.1:$p/shot?path=regress_$name.png" | head -c 140)"
  echo "status2: $(curl -s --noproxy '*' "http://127.0.0.1:$p/status" | head -c 240)"
  echo "js     : $(curl -s --noproxy '*' --get --data-urlencode "expr=1+1" "http://127.0.0.1:$p/js" | head -c 100)"
  echo "shot2  : $(curl -s --noproxy '*' --max-time 10 "http://127.0.0.1:$p/shot?path=regress2_$name.png" | head -c 120)"
done

curl -s --noproxy '*' "http://127.0.0.1:9481/quit" >/dev/null
curl -s --noproxy '*' "http://127.0.0.1:9482/quit" >/dev/null
sleep 1
kill $MOCK 2>/dev/null
kill $NPID $PPID2 2>/dev/null

echo "--- node log ---"; cat /tmp/cdp_node2.log
echo "--- py log ---";   cat /tmp/cdp_py2.log
echo "--- mock log ---"; cat /tmp/mock_cdp2.log
ls -la regress_*.png regress2_*.png 2>&1
rm -f regress_*.png regress2_*.png
rm -rf tests/tmp
