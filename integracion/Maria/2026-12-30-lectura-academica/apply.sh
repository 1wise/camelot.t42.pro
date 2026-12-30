#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]]
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
(cd "$src" && sha256sum -c MANIFEST.sha256)
svc=t42-labyrinth-v3-alawise.service
lab=$(systemctl show "$svc" -p WorkingDirectory --value)
[[ "$lab" == /opt/t42-labyrinth/* && -d "$lab/node_modules" ]]
health(){ curl -fsS --max-time 5 http://127.0.0.1:8054/api/health | python3 -c 'import json,sys; print(json.load(sys.stdin)["buildId"])'; }
old=t42-v3.0-rc.1-mariane-anecdotes-2026-12-30
new=t42-v3.0-rc.1-lectura-academica-2026-12-30
v=$(health)
[[ "$v" == "$new" ]] && { echo 'LECTURA ACADÉMICA YA ACTIVA'; exit 0; }
[[ "$v" == "$old" ]]
(cd "$lab" && sha256sum -c "$src/base.sha256")
files=(server.ts tests/maria-integration-v3rc.test.ts tests/puck-v3-reassignment.test.ts)
newfiles=(src/server/academicReading.ts tests/academic-reading.test.ts)
for f in "${newfiles[@]}"; do [[ ! -e "$lab/$f" ]]; done
stage=$(mktemp -d /opt/t42-labyrinth/.lectura-preflight.XXXXXX)
trap 'rm -rf "$stage"' EXIT
rsync -a --exclude=node_modules --exclude=.git --exclude='.env*' --exclude=dist --exclude=private-state "$lab/" "$stage/"
ln -s "$lab/node_modules" "$stage/node_modules"
git -C "$stage" apply --check "$src/lectura.patch"
git -C "$stage" apply "$src/lectura.patch"
for f in "${newfiles[@]}"; do install -m644 "$src/$(basename "$f")" "$stage/$f"; done
(cd "$stage" && npm test && node --import tsx --test tests/academic-reading.test.ts tests/fox-rag-client.test.ts tests/mariane-anecdote.test.ts)
idle(){
 curl -fsS --max-time 5 http://127.0.0.1:8055/healthz | python3 -c 'import sys,json;d=json.load(sys.stdin);assert d["activeSessions"]==0 and d["pendingConnections"]==0'
 python3 -c 'import json;assert json.load(open("/var/lib/t42-ws-helper/lease.json"))["phase"]=="idle"'
 [[ $(LC_ALL=C virsh domstate t42-psico-ws) == 'shut off' ]]
}
idle
backup=/var/backups/t42-labyrinth/lectura-$(date +%Y%m%d-%H%M%S)
install -d -m700 "$backup"
for f in "${files[@]}"; do install -d "$backup/$(dirname "$f")"; cp -a "$lab/$f" "$backup/$f"; done
changed=0; stopped=0
finish(){
 rc=$?; trap - EXIT
 if ((rc && changed)); then
   for f in "${files[@]}"; do cp -a "$backup/$f" "$lab/$f"; done
   for f in "${newfiles[@]}"; do rm -f "$lab/$f"; done
   restorecon -RF "$lab/server.ts" "$lab/src/server" "$lab/tests" || true
   systemctl restart "$svc" || true
 elif ((rc && stopped)); then systemctl start "$svc" || true
 fi
 rm -rf "$stage"
 exit "$rc"
}
trap finish EXIT
systemctl stop "$svc"; stopped=1
idle
changed=1
git -C "$lab" apply "$src/lectura.patch"
for f in "${newfiles[@]}"; do install -m644 "$src/$(basename "$f")" "$lab/$f"; done
restorecon -RF "$lab/server.ts" "$lab/src/server" "$lab/tests"
systemctl start "$svc"; stopped=0
for i in {1..25}; do
 if [[ $(health 2>/dev/null || true) == "$new" ]]; then break; fi
 sleep 1
done
[[ $(health) == "$new" ]]
echo "LECTURA ACADÉMICA ACTIVA · copia $backup"
