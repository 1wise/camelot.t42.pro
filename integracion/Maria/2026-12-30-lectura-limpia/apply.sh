#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]]
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
(cd "$src" && sha256sum -c MANIFEST.sha256)
health(){ curl -fsS --max-time 15 http://127.0.0.1:8054/api/health | python3 -c 'import json,sys;print(json.load(sys.stdin)["buildId"])'; }
v=$(health)
if [[ "$v" == t42-v3.0-rc.1-lectura-limpia-2026-12-30 ]]; then echo 'LECTURA LIMPIA YA ACTIVA'; exit 0; fi
[[ "$v" == t42-v3.0-rc.1-lectura-academica-2026-12-30 ]]
svc=t42-labyrinth-v3-alawise.service
lab=$(systemctl show "$svc" -p WorkingDirectory --value)
[[ "$lab" == /opt/t42-labyrinth/* && -d "$lab/node_modules" && -d "$lab/dist" ]]
(cd "$lab" && sha256sum -c "$src/base.sha256")
files=(server.ts src/server/academicReading.ts src/engine/vfs.ts tests/maria-integration-v3rc.test.ts)
new=(src/engine/narrativeMarkers.ts tests/narrative-display.test.ts)
for f in "${new[@]}"; do [[ ! -e "$lab/$f" ]]; done
stage=$(mktemp -d /opt/t42-labyrinth/.lectura-limpia-preflight.XXXXXX);trap 'rm -rf "$stage"' EXIT
rsync -a --exclude=node_modules --exclude=.git --exclude=.env --exclude='.env.local' --exclude='.env.production' --exclude='.env.production.local' --exclude=dist --exclude=private-state "$lab/" "$stage/"
ln -s "$lab/node_modules" "$stage/node_modules"
git -C "$stage" apply --check "$src/lectura-limpia.patch"
git -C "$stage" apply "$src/lectura-limpia.patch"
for f in "${new[@]}"; do install -m644 "$src/$(basename "$f")" "$stage/$f"; done
(cd "$stage" && npm test && node --import tsx --test tests/fox-rag-client.test.ts tests/mariane-anecdote.test.ts tests/academic-reading.test.ts tests/narrative-display.test.ts && npm run build)
idle(){
 curl -fsS --max-time 5 http://127.0.0.1:8055/healthz | python3 -c 'import sys,json;d=json.load(sys.stdin);assert d["activeSessions"]==0 and d["pendingConnections"]==0'
 python3 -c 'import json;assert json.load(open("/var/lib/t42-ws-helper/lease.json"))["phase"]=="idle"'
 [[ $(LC_ALL=C virsh domstate t42-psico-ws) == 'shut off' ]]
}
idle
backup=/var/backups/t42-labyrinth/lectura-limpia-$(date +%Y%m%d-%H%M%S)
install -d -m700 "$backup"
for f in "${files[@]}"; do install -d "$backup/$(dirname "$f")";cp -a "$lab/$f" "$backup/$f"; done
cp -a "$lab/dist" "$backup/dist"
distnew=$(mktemp -d "$lab/.lectura-limpia-dist.XXXXXX")
cp -a "$stage/dist/." "$distnew/"
chmod --reference="$lab/dist" "$distnew"
distold="$distnew.old"
changed=0;stopped=0;swapped=0
finish(){
 rc=$?;trap - EXIT
 if ((rc && changed)); then
   for f in "${files[@]}"; do cp -a "$backup/$f" "$lab/$f"; done
   for f in "${new[@]}"; do rm -f "$lab/$f"; done
   if [[ -d "$distold" ]]; then
      if [[ -d "$lab/dist" ]]; then mv "$lab/dist" "$distnew.failed"; fi
      mv "$distold" "$lab/dist"
   fi
   restorecon -RF "$lab/dist" "$lab/src/server" "$lab/src/engine" "$lab/server.ts" || true
   systemctl restart "$svc" || true
 elif ((rc && stopped)); then
   systemctl start "$svc" || true
 fi
 if ((rc==0)) && [[ -d "$distold" ]]; then rm -rf "$distold"; fi
 rm -rf "$stage" "$distnew"
 exit "$rc"
}
trap finish EXIT
systemctl stop "$svc";stopped=1
idle
changed=1
git -C "$lab" apply "$src/lectura-limpia.patch"
for f in "${new[@]}"; do install -m644 "$src/$(basename "$f")" "$lab/$f"; done
mv "$lab/dist" "$distold"
mv "$distnew" "$lab/dist";swapped=1
restorecon -RF "$lab/dist" "$lab/src/server" "$lab/src/engine" "$lab/server.ts" "$lab/tests"
systemctl start "$svc";stopped=0
for i in {1..25}; do
 if curl -fsS --max-time 2 http://127.0.0.1:8054/api/health >"$stage/health.json" 2>/dev/null; then break; fi
 sleep 1
done
python3 - "$stage/health.json" <<'PY'
import json,sys
d=json.load(open(sys.argv[1]));assert d['buildId']=='t42-v3.0-rc.1-lectura-limpia-2026-12-30'
assert d['marianeAnecdotes']['configured'] and d['marianeAnecdotes']['onDemand'] and not d['marianeAnecdotes']['evidenceAuthority']
assert d['alawiseRag']['configured'] and d['foxRag']['configured']
print('LECTURA LIMPIA · RAG ALAWISE + FOX CONSERVADOS')
PY
# Verify the private-configured service without consuming a live LLM request.
code=$(curl -fsS --max-time 10 http://127.0.0.1:8054/ | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' | head -1)
[[ -n "$code" ]]
curl -fsS --max-time 15 "http://127.0.0.1:8054$code" -o "$stage/frontend.js"
grep -q 'Anecdotario de Mariane' "$stage/frontend.js"
echo "LECTURA LIMPIA ACTIVA · copia $backup"
