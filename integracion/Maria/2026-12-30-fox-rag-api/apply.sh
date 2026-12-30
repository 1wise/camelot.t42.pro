#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]]
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
fox=/opt/fox-ask-jeeves/0.2.0
api=fox-ask-jeeves-api.service
timer=fox-ask-jeeves-tick.timer
tick=fox-ask-jeeves-tick.service
models=fox-noc-models.service
labsvc=t42-labyrinth-v3-alawise.service
gw=t42-camelot-ws-pilot.service
key=/etc/fox-ask-jeeves/private/fox-rag-token
foxdrop="/etc/systemd/system/$api.d/91-labyrinth-rag.conf"
labdrop="/etc/systemd/system/$labsvc.d/91-fox-rag.conf"
foxfiles=(api.py observatory.py tag_engine.py rag.py)
foxtests=(test_observatory.py test_performance.py)
labfiles=(server.ts src/server/engineRolePolicy.ts tests/maria-integration-v3rc.test.ts)
(cd "$src" && sha256sum -c MANIFEST.sha256)
foxv=$(curl -fsS --max-time 20 http://127.0.0.1:8790/health | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')
labv=$(curl -fsS --max-time 10 http://127.0.0.1:8054/api/health | python3 -c 'import json,sys;print(json.load(sys.stdin)["buildId"])')
if [[ "$foxv" == 0.2.19 && "$labv" == t42-v3.0-rc.1-fox-rag-api-2026-12-30 ]]; then echo 'PASARELA YA INSTALADA'; exit 0; fi
[[ "$foxv" == 0.2.17 || "$foxv" == 0.2.18 ]]
[[ "$labv" == t42-v3.0-rc.1-fox-orientacion-2026-12-28 ]]
lab=$(systemctl show "$labsvc" -p WorkingDirectory --value)
[[ "$lab" == /opt/t42-labyrinth/* && -d "$lab/node_modules" ]]
(cd "$fox" && sha256sum -c "$src/fox-base-$foxv.sha256")
(cd "$lab" && sha256sum -c "$src/camelot-base.sha256")
for f in "$key" "$foxdrop" "$labdrop" "$fox/fox_crawler/labyrinth_rag.py" "$fox/tests/test_labyrinth_rag.py" "$lab/src/server/foxRagClient.ts" "$lab/tests/fox-rag-client.test.ts"; do
 [[ ! -e "$f" ]] || { echo "Ya existe $f; no se modifica." >&2; exit 1; }
done
stage=$(mktemp -d /opt/t42-labyrinth/.fox-rag-preflight.XXXXXX);trap 'rm -rf "$stage"' EXIT
mkdir "$stage/fox" "$stage/lab"
cp -a "$fox"/{fox_crawler,data,dist,tests,simulate.py,cobertura.py,library_import.py,fox_rag.py,model_web.py} "$stage/fox/"
for f in "${foxfiles[@]}" labyrinth_rag.py; do install -m644 "$src/$f" "$stage/fox/fox_crawler/$f"; done
for f in "${foxtests[@]}" test_labyrinth_rag.py; do install -m644 "$src/$f" "$stage/fox/tests/$f"; done
(cd "$stage/fox" && PYTHONDONTWRITEBYTECODE=1 "$fox/.venv/bin/python" -m unittest discover -s tests -q)
# Copy source without live private state, production .env, git or dependencies.
rsync -a --exclude=node_modules --exclude=.git --exclude=.env --exclude='.env.local' --exclude='.env.production' --exclude='.env.production.local' --exclude=dist --exclude=private-state "$lab/" "$stage/lab/"
ln -s "$lab/node_modules" "$stage/lab/node_modules"
git -C "$stage/lab" apply --check "$src/camelot.patch"
git -C "$stage/lab" apply "$src/camelot.patch"
install -m644 "$src/foxRagClient.ts" "$stage/lab/src/server/foxRagClient.ts"
install -m644 "$src/fox-rag-client.test.ts" "$stage/lab/tests/fox-rag-client.test.ts"
(cd "$stage/lab" && npm test && node --import tsx --test tests/fox-rag-client.test.ts && npm run build)
# Do not change a running player's VM or a pending grant.
idle(){
 curl -fsS --max-time 5 http://127.0.0.1:8055/healthz | python3 -c 'import sys,json;d=json.load(sys.stdin);assert d["activeSessions"]==0 and d["pendingConnections"]==0'
 python3 -c 'import json;d=json.load(open("/var/lib/t42-ws-helper/lease.json"));assert d["phase"]=="idle"'
 [[ $(LC_ALL=C virsh domstate t42-psico-ws) == 'shut off' ]]
}
idle
backup=/var/backups/fox-noc/labyrinth-rag-$(date +%Y%m%d-%H%M%S)
install -d -m700 "$backup"/{fox,lab}
for f in "${foxfiles[@]}"; do cp -a "$fox/fox_crawler/$f" "$backup/fox/$f"; done
for f in "${foxtests[@]}"; do [[ ! -e "$fox/tests/$f" ]] || cp -a "$fox/tests/$f" "$backup/fox/$f"; done
for f in "${labfiles[@]}"; do install -d "$backup/lab/$(dirname "$f")"; cp -a "$lab/$f" "$backup/lab/$f"; done
timer_active=0; models_active=0
systemctl is-active --quiet "$timer" && timer_active=1
systemctl is-active --quiet "$models" && models_active=1
regen(){
 (cd "$fox" && runuser -u fox-crawler -- env PYTHONDONTWRITEBYTECODE=1 "$fox/.venv/bin/python" -m fox_crawler.worker init >/dev/null)
}
changed=0;lab_stopped=0
finish(){
 rc=$?
 trap - EXIT
 if ((rc && changed)); then
  echo 'Revirtiendo integración, sin borrar SQLite ni partidas.' >&2
  for f in "${foxfiles[@]}"; do cp -a "$backup/fox/$f" "$fox/fox_crawler/$f"; done
  for f in "${foxtests[@]}"; do
   if [[ -e "$backup/fox/$f" ]]; then cp -a "$backup/fox/$f" "$fox/tests/$f"; else rm -f "$fox/tests/$f"; fi
  done
  rm -f "$fox/fox_crawler/labyrinth_rag.py" "$fox/tests/test_labyrinth_rag.py"
  for f in "${labfiles[@]}"; do cp -a "$backup/lab/$f" "$lab/$f"; done
  rm -f "$lab/src/server/foxRagClient.ts" "$lab/tests/fox-rag-client.test.ts" "$key" "$foxdrop" "$labdrop"
  restorecon "$fox/fox_crawler/"*.py "$fox/tests/"*.py "$lab/server.ts" "$lab/src/server/engineRolePolicy.ts" || true
  systemctl daemon-reload || true
  regen || true
  systemctl restart "$api" || true
  if ((models_active)); then systemctl restart "$models" || true; fi
  systemctl restart "$labsvc" || true
 elif ((rc && lab_stopped)); then
  systemctl start "$labsvc" || true
 fi
 if ((timer_active)); then systemctl start "$timer" || true; fi
 rm -rf "$stage"
 exit "$rc"
}
trap finish EXIT
systemctl stop "$timer"
for i in {1..310}; do
 [[ $(systemctl show -p ActiveState --value "$tick") =~ ^(inactive|failed)$ ]] && break
 sleep 1
done
[[ $(systemctl show -p ActiveState --value "$tick") =~ ^(inactive|failed)$ ]]
idle
# Stop only the application to prevent new grants during source swap; gateway stays running.
systemctl stop "$labsvc";lab_stopped=1
idle
changed=1
for f in "${foxfiles[@]}" labyrinth_rag.py; do install -m644 "$src/$f" "$fox/fox_crawler/$f"; done
for f in "${foxtests[@]}" test_labyrinth_rag.py; do install -m644 "$src/$f" "$fox/tests/$f"; done
git -C "$lab" apply "$src/camelot.patch"
install -m644 "$src/foxRagClient.ts" "$lab/src/server/foxRagClient.ts"
install -m644 "$src/fox-rag-client.test.ts" "$lab/tests/fox-rag-client.test.ts"
install -d -m700 "$(dirname "$key")"
(umask 077; openssl rand -hex 32 >"$key")
chmod 0400 "$key";chown root:root "$key"
install -d -m755 "$(dirname "$foxdrop")" "$(dirname "$labdrop")"
printf '[Service]\nLoadCredential=fox-rag-token:%s\n' "$key" >"$foxdrop"
printf '[Service]\nLoadCredential=fox-rag-token:%s\nEnvironment=FOX_RAG_ENABLED=1\n' "$key" >"$labdrop"
restorecon "$key" "$foxdrop" "$labdrop" "$fox/fox_crawler/"*.py "$fox/tests/"*.py "$lab/server.ts" "$lab/src/server/"{foxRagClient,engineRolePolicy}.ts "$lab/tests/"{fox-rag-client,maria-integration-v3rc}.test.ts
systemctl daemon-reload
regen
systemctl restart "$api"
if ((models_active)); then systemctl restart "$models"; fi
for i in {1..25}; do
 if curl -fsS --max-time 2 http://127.0.0.1:8790/health >"$stage/fox-health.json" 2>/dev/null; then break; fi
 sleep 1
done
python3 -c 'import json,sys;assert json.load(open(sys.argv[1]))["version"]=="0.2.19"' "$stage/fox-health.json"
# Real loopback API, no upstream sources or LLM calls. Credentials never on command line.
python3 - "$key" <<'PY'
import hashlib,json,sys,urllib.request,urllib.error,time
token=open(sys.argv[1]).read().strip();url='http://127.0.0.1:8790/api/v1/labyrinth/rag'
def request(purpose,auth=True):
 body=json.dumps({'profile':'systems','purpose':purpose}).encode()
 req=urllib.request.Request(url,body,{'Content-Type':'application/json',**({'Authorization':'Bearer '+token} if auth else {})})
 with urllib.request.urlopen(req,timeout=15) as r:return json.load(r)
try:request('puck_narrative',False);raise AssertionError('Unauthorized access')
except urllib.error.HTTPError as e:assert e.code==401
for purpose,collection in [('puck_narrative','atlas'),('mariane_analysis','observatorio')]:
 start=time.monotonic();d=request(purpose)
 assert d['collection']==collection and d['schemaVersion']=='fox-labyrinth-rag-v1'
 hits=json.loads(d['contextJson']);assert 0<len(hits)<=3 and all(h['collection']==collection for h in hits)
 assert hashlib.sha256(d['contextJson'].encode()).hexdigest()==d['contextSha256']
 print(purpose, '· referencias', len(hits), '· tiempo', round(time.monotonic()-start,2),'s')
PY
# Keep private route off both public virtual hosts.
for host in fox.ask-jeeves.pro fox.malapinta.es; do
 status=$(curl -4sS --max-time 15 --resolve "$host:443:127.0.0.1" -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"profile":"systems","purpose":"puck_narrative"}' "https://$host/api/v1/labyrinth/rag")
 [[ "$status" == 404 || "$status" == 403 ]] || { echo "Ruta privada: $host devolvió $status" >&2; exit 1; }
done
systemctl start "$labsvc";lab_stopped=0
for i in {1..25}; do
 if curl -fsS --max-time 2 http://127.0.0.1:8054/api/health >"$stage/lab-health.json" 2>/dev/null; then break; fi
 sleep 1
done
python3 - "$stage/lab-health.json" <<'PY'
import json,sys
d=json.load(open(sys.argv[1]));assert d['buildId']=='t42-v3.0-rc.1-fox-rag-api-2026-12-30'
assert d['foxRag']['enabled'] and d['foxRag']['configured']
assert d['alawiseRag']['enabled'] and d['alawiseRag']['configured']
print('ALA WISE + FOX RAG CONFIGURADOS',d['buildId'])
PY
for host in fox.ask-jeeves.pro fox.malapinta.es; do
 prefix=""; [[ "$host" == fox.malapinta.es ]] && prefix=noc-
 curl -4fsS --max-time 20 --resolve "$host:443:127.0.0.1" "https://$host/${prefix}observatorio.json" -o "$stage/$host.json" -w "$host HTTP %{http_code} %{time_total}s\n"
done
python3 - "$stage" <<'PY'
import json,sys
from pathlib import Path
p=Path(sys.argv[1]);a=json.loads((p/'fox.ask-jeeves.pro.json').read_text());b=json.loads((p/'fox.malapinta.es.json').read_text())
assert a==b and a['publicLimit'] is None and a['publicCount']==a['totalDistinct'] and len(a['tagConfigurationSha256'])==64
print('OBSERVATORIO COMPARTIDO',a['totalDistinct'],'referencias')
PY
echo "PASARELA RAG FOX → LABYRINTH ACTIVA · copia $backup"
