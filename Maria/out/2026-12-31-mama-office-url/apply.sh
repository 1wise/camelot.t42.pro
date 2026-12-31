#!/bin/bash
set -Eeuo pipefail
[[ $(id -u) = 0 && $(hostname -s) = camelot ]] || { echo 'Ejecutar en Camelot con sudo';exit 1; }
mountpoint -q /srv
here=$(cd "$(dirname "$0")" && pwd)
(cd "$here";sha256sum -c SHA256SUMS)
unit=t42-labyrinth-v3-alawise
office=mama-office-catedra.service
active=$(systemctl show "$unit" -p WorkingDirectory --value)
[[ "$active" == /opt/t42-labyrinth/* && -d "$active/dist/assets" && -d "$active/node_modules" ]]
systemctl is-active --quiet "$unit"
systemctl is-active --quiet "$office"
gamepid=$(systemctl show "$unit" -p MainPID --value)
officepid=$(systemctl show "$office" -p MainPID --value)
inc=/etc/nginx/fox-t42-mama.inc
[[ -f "$inc" && ! -L "$inc" ]]
printf '%s  %s\n' \
 521197874ac7530e409d1870a29d3eece2830078063add80b11ef97671fdfc3b "$inc" \
 96d3af64ea54e5567147df8de50e38ff2170fb350447ec9a8b2af6a55bc7c02a "$active/src/engine/mamaLearningCycle.ts" \
 da65f84889c93e14a5b11532a8bffd8e4f877f9faffb5e56d08d3c9239082b24 "$active/tests/mama-learning-cycle.test.ts" | sha256sum -c -
nginx -V 2>&1 | grep -Fq -- '--with-http_sub_module' || { echo 'Nginx sin módulo sub_filter; no se modifica nada.';exit 1; }
curl -fsS http://127.0.0.1:8054/api/health | python3 -c 'import sys,json; d=json.load(sys.stdin); assert d["ok"] and d["buildId"]=="t42-v3.0-rc.1-lectura-limpia-2026-12-30"'
install -d -m755 /srv/fox-builds /srv/fox-recovery/patches
work=$(mktemp -d /srv/fox-builds/mama-office.XXXXXX)
backup=$(mktemp -d /srv/fox-recovery/patches/mama-office.XXXXXX)
chmod 700 "$work" "$backup"
for p in package.json package-lock.json tsconfig.json vite.config.ts index.html src public assets trees rag tests config.json metadata.json;do
 [[ ! -e "$active/$p" ]] || cp -a "$active/$p" "$work/"
done
rm -rf -- "$work/public/expedientes"
ln -s "$active/node_modules" "$work/node_modules"
install -m644 "$here/mamaLearningCycle.ts" "$work/src/engine/mamaLearningCycle.ts"
install -m644 "$here/mama-learning-cycle.test.ts" "$work/tests/mama-learning-cycle.test.ts"
(cd "$work";node --import tsx --test tests/mama-learning-cycle.test.ts; npm run build)
python3 - "$work/dist" "$active/dist" <<'PY'
from pathlib import Path
import sys,re
new,old=map(Path,sys.argv[1:]); idx=(new/'index.html').read_text()
assets=re.findall(r'(?:src|href)="(/assets/[^"]+\.(?:js|css))"',idx)
assert assets
assert any('/mama-office/' in (new/a.lstrip('/')).read_text() for a in assets if a.endswith('.js'))
for a in assets: assert (new/a.lstrip('/')).is_file(),a
for p in (new/'assets').iterdir():
 if p.is_file() and (q:=old/'assets'/p.name).exists():assert p.read_bytes()==q.read_bytes(),p.name
PY
cp -a "$inc" "$backup/nginx.inc"
cp -a "$active/dist/index.html" "$backup/index.html"
cp -a "$active/src/engine/mamaLearningCycle.ts" "$backup/"
cp -a "$active/tests/mama-learning-cycle.test.ts" "$backup/"
changed=0
rollback(){
 rc=$?;trap - EXIT
 if ((rc && changed));then
  echo 'Revirtiendo URL e índice del frontend; no se reinician las aplicaciones.' >&2
  cp -a "$backup/nginx.inc" "$inc"
  cp -a "$backup/mamaLearningCycle.ts" "$active/src/engine/mamaLearningCycle.ts"
  cp -a "$backup/mama-learning-cycle.test.ts" "$active/tests/mama-learning-cycle.test.ts"
  cp -a "$backup/index.html" "$active/dist/.mama-office-rollback"
  mv -f "$active/dist/.mama-office-rollback" "$active/dist/index.html"
  nginx -t && systemctl reload nginx || true
 fi
 echo "Copia: $backup; candidata: $work"
 exit "$rc"
}
trap rollback EXIT
# Only immutable new assets; retain all previous hashed bundles for existing clients.
for p in "$work"/dist/assets/*;do
 [[ -f "$p" ]] || continue
 name=$(basename "$p")
 if [[ ! -e "$active/dist/assets/$name" ]];then
  install -m644 "$p" "$active/dist/assets/.mama-office-$name"
  restorecon "$active/dist/assets/.mama-office-$name"
  mv "$active/dist/assets/.mama-office-$name" "$active/dist/assets/$name"
 fi
done
changed=1
install -m644 "$here/fox-mama.inc" "$inc";restorecon "$inc"
nginx -t;systemctl reload nginx
fetch(){ for i in {1..12};do curl --noproxy '*' -4fsS --max-time 10 "$@" >"$work/verify" 2>/dev/null && return 0;sleep 1;done;return 1; }
for d in labyrinth.t42.pro fox.malapinta.es;do
 fetch "https://$d/mama-office/health"
 python3 - "$work/verify" <<'PY'
import json,sys
d=json.load(open(sys.argv[1]));assert d['ok'] and d['version']=='0.4.2' and isinstance(d['localAccess'],bool)
PY
 fetch "https://$d/mama-office/"
 grep -Fq '05 · Mama Ask-Jeeves' "$work/verify"
 grep -Fq '/mama-office/api/assist' "$work/verify"
 grep -Fq '/mama-office/mapa/' "$work/verify"
 grep -Fq '/mama-office/offline.html' "$work/verify"
 fetch "https://$d/mama-office/offline.html"
 cmp "$work/verify" /srv/t42-mama/0.4.2/mama-catedra.html
 fetch "https://$d/mama-office/mapa/mapa.json"
 cmp "$work/verify" /srv/t42-mama/0.4.2/map/mapa.json
 curl --noproxy '*' -4sS --max-time 10 -D "$work/headers" -o /dev/null "https://$d/mama-catedra/" 
 grep -Eq '^HTTP/[^ ]+ 308' "$work/headers"
 grep -Eiq '^location: (https://[^/]+)?/mama-office/[[:space:]]*$' "$work/headers"
 # Do not invoke a model: missing nonce must be rejected for the new endpoint.
 code=$(curl --noproxy '*' -4sS --max-time 10 -o /dev/null -w '%{http_code}' -X POST -H "Origin: https://$d" -H 'Content-Type: application/json' --data '{}' "https://$d/mama-office/api/assist")
 [[ "$code" = 403 ]]
 echo "$d · MAMA OFFICE + REDIRECCIÓN + CONTROL API OK"
done
install -m644 "$here/mamaLearningCycle.ts" "$active/src/engine/mamaLearningCycle.ts"
install -m644 "$here/mama-learning-cycle.test.ts" "$active/tests/mama-learning-cycle.test.ts"
restorecon "$active/src/engine/mamaLearningCycle.ts" "$active/tests/mama-learning-cycle.test.ts"
install -m644 "$work/dist/index.html" "$active/dist/.mama-office-index"
restorecon "$active/dist/.mama-office-index"
mv -f "$active/dist/.mama-office-index" "$active/dist/index.html"
cmp "$active/dist/index.html" <(curl -fsS http://127.0.0.1:8054/)
for i in {1..12};do
 fetch https://labyrinth.t42.pro/ && cmp -s "$work/verify" "$active/dist/index.html" && break
 sleep 1
done
cmp "$work/verify" "$active/dist/index.html"
[[ $(systemctl show "$unit" -p MainPID --value) = "$gamepid" && $(systemctl show "$office" -p MainPID --value) = "$officepid" ]]
echo 'MAMA OFFICE ACTIVO · Juego y despacho sin reinicios'
