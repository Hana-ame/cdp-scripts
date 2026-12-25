#!/usr/bin/env bash
set -u
pkill -f mock_cdp.py 2>/dev/null; pkill -f cdp_daemon.py 2>/dev/null; sleep 0.3
TMP=/tmp/ecd_wsl
mkdir -p $TMP/tests/tmp
if [ ! -f "$TMP/tests/mock_cdp.py" ]; then
  rm -rf $TMP; cp -r "/mnt/c/Users/<user>/WorkBuddy/2026-12-03-02-03-04/_extract/_gh_edge/edge-cdp-daemon" $TMP
fi
cd $TMP || exit 9
printf '9987\n/devtools/browser/mock-uuid\n' > tests/tmp/DevToolsActivePort
export CDP_DAEMON_TOKEN=TEST_TOKEN
export CDP_DEVTOOLS_PORT_FILE=tests/tmp/DevToolsActivePort

# one persistent mock across both runs (as in ci.yml)
nohup python3 tests/mock_cdp.py 9987 > mock.log 2>&1 < /dev/null &
sleep 0.8

for run in 1 2; do
  echo "===== ws_smoke run $run (same mock, fresh daemon) ====="
  nohup python3 python/cdp_daemon.py --port 9481 > py_$run.log 2>&1 < /dev/null &
  for i in $(seq 1 50); do
    curl -fsS -H "Authorization: Bearer $CDP_DAEMON_TOKEN" http://127.0.0.1:9481/json/version >/dev/null 2>&1 && break
    sleep 0.2
  done
  python3 tests/ws_smoke.py 9481 2>&1 | tail -6
  echo "run $run rc=${PIPESTATUS[0]}"
  sleep 0.5
done
pkill -f mock_cdp.py 2>/dev/null; pkill -f cdp_daemon.py 2>/dev/null
