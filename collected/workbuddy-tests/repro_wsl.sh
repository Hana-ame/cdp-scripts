#!/usr/bin/env bash
set -u
pkill -f mock_cdp.py 2>/dev/null
pkill -f cdp_daemon.py 2>/dev/null
sleep 0.3
rm -rf /tmp/ecd_wsl
cp -r "/mnt/c/Users/<user>/WorkBuddy/2026-12-03-02-03-04/_extract/_gh_edge/edge-cdp-daemon" /tmp/ecd_wsl
cd /tmp/ecd_wsl || exit 9
mkdir -p tests/tmp
printf '9987\n/devtools/browser/mock-uuid\n' > tests/tmp/DevToolsActivePort
nohup python3 tests/mock_cdp.py 9987 > mock.log 2>&1 < /dev/null &
sleep 0.8
export CDP_DAEMON_TOKEN=TEST_TOKEN
export CDP_DEVTOOLS_PORT_FILE=tests/tmp/DevToolsActivePort
nohup python3 python/cdp_daemon.py --port 9481 > py.log 2>&1 < /dev/null &
sleep 1.2
python3 tests/ws_smoke.py 9481
rc=$?
echo "SMOKE_EXIT=$rc"
tail -5 py.log
pkill -f mock_cdp.py 2>/dev/null
pkill -f cdp_daemon.py 2>/dev/null
exit $rc
