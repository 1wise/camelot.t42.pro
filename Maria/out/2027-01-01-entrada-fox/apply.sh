#!/usr/bin/env bash
# Sólo frontend: nueva portada HTML y recursos inmutables, sin reiniciar servicios.
set -Eeuo pipefail
[[ ${1:-} == --apply && $(id -u) == 0 && $(hostname -s) == camelot ]] || { echo 'Uso: sudo bash apply.sh --apply en Camelot'; exit 2; }
mountpoint -q /srv
here=$(cd "$(dirname "$0")" && pwd)
repo=$(realpath "$here/../../..")
(cd "$repo"; sha256sum -c "$here/candidate.sha256")
install -d -m755 /srv/fox-builds /srv/fox-recovery/patches
exec 9>/srv/fox-builds/entrada-fox.lock
flock -n 9
unit=t42-labyrinth-v3-alawise.service
active=$(systemctl show "$unit" -p WorkingDirectory --value)
[[ "$active" == /opt/t42-labyrinth/* && -d "$active/dist/assets" && -d "$active/node_modules" ]]
health(){ curl -fsS --max-time 8 "$@" | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d["ok"] and d["version"]=="3.1.0-rc.1" and d.get("forgeProgressVersion")=="tracked-recreation-v1" and d.get("marianeOrientationVersion")=="erudito-study-v1"'; }
health http://127.0.0.1:8054/api/health
check_base(){
 (cd "$active"; sha256sum -c "$here/base.sha256")
 [[ -f "$active/src/components/SessionBackupDialog.tsx" && -f "$active/src/engine/sessionBackup.ts" && ! -e "$active/src/components/FoxEntryLinks.tsx" ]]
}
check_base
work=$(mktemp -d /srv/fox-builds/entrada-fox.XXXXXX)
backup=$(mktemp -d /srv/fox-recovery/patches/entrada-fox.XXXXXX)
chmod 700 "$work" "$backup"
for p in package.json package-lock.json tsconfig.json vite.config.ts index.html src assets trees rag tests tools deploy integracion Ei config.json metadata.json camelot-ws-gateway.ts server.ts; do
 [[ ! -e "$active/$p" ]] || cp -a "$active/$p" "$work/"
done
mkdir -p "$work/public"
rsync -a --exclude='/expedientes/' "$active/public/" "$work/public/"
ln -s "$active/node_modules" "$work/node_modules"
while read -r h p;do
 mkdir -p "$work/$(dirname "$p")";install -m644 "$repo/$p" "$work/$p"
done < "$here/candidate.sha256"
(cd "$work"; npm test; npm run build)
python3 - "$work/dist" "$active/dist" <<'PY'
from pathlib import Path
import sys,re
new,old=map(Path,sys.argv[1:]);idx=(new/'index.html').read_text()
assets=re.findall(r'(?:src|href)="(/assets/[^"]+\.(?:js|css))"',idx)
assert assets and any(all(t in (new/a.lstrip('/')).read_text() for t in ('Abrir formulario de contacto','Guardar / recuperar partida','Confirmar recuperación','Recursos técnicos, Git y descargas','Examen entre jornadas','Jugar al Tomo I · FOX','Jugar en el tablero','Práctica independiente · Ei-go-1')) for a in assets if a.endswith('.js'))
for a in assets: assert (new/a.lstrip('/')).is_file(),a
for p in (new/'assets').iterdir():
 if p.is_file() and (q:=old/'assets'/p.name).exists(): assert p.read_bytes()==q.read_bytes(),p.name
print('Bundle completo; recursos anteriores intactos')
PY
check_base
health http://127.0.0.1:8054/api/health
pid=$(systemctl show "$unit" -p MainPID --value)
while read -r h p;do mkdir -p "$backup/$(dirname "$p")";cp -a "$active/$p" "$backup/$p";done < "$here/base.sha256"
mkdir -p "$backup/dist";cp -a "$active/dist/index.html" "$backup/dist/index.html"
for p in "$work"/dist/assets/*;do
 [[ -f "$p" ]] || continue
 n=$(basename "$p")
 if [[ ! -e "$active/dist/assets/$n" ]];then
  install -m644 "$p" "$active/dist/assets/.entrada-fox-$n";restorecon "$active/dist/assets/.entrada-fox-$n";mv "$active/dist/assets/.entrada-fox-$n" "$active/dist/assets/$n"
 fi
done
modified=0
rollback(){
 rc=$?;trap - EXIT
 if ((rc && modified));then
  echo 'Revirtiendo código y portada, sin reiniciar servicios' >&2
  while read -r h p;do cp -a "$backup/$p" "$active/$p";done < "$here/base.sha256"
  rm -f "$active/src/components/FoxEntryLinks.tsx"
  cp -a "$backup/dist/index.html" "$active/dist/.entrada-fox-rollback";mv -f "$active/dist/.entrada-fox-rollback" "$active/dist/index.html"
 fi
 echo "Copia: $backup · candidata: $work"
 exit "$rc"
}
trap rollback EXIT
modified=1
while read -r h p;do
 install -m644 "$repo/$p" "$active/$p";restorecon "$active/$p"
done < "$here/candidate.sha256"
install -m644 "$work/dist/index.html" "$active/dist/.entrada-fox-new-index";restorecon "$active/dist/.entrada-fox-new-index";mv -f "$active/dist/.entrada-fox-new-index" "$active/dist/index.html"
cmp "$active/dist/index.html" <(curl -fsS --max-time 8 http://127.0.0.1:8054/)
for i in {1..15};do
 if curl -4fsS --max-time 8 --resolve labyrinth.t42.pro:443:144.217.182.189 https://labyrinth.t42.pro/ >"$work/index.verify" && cmp -s "$work/index.verify" "$active/dist/index.html";then break;fi
 sleep 1
done
cmp "$work/index.verify" "$active/dist/index.html"
health --resolve labyrinth.t42.pro:443:144.217.182.189 https://labyrinth.t42.pro/api/health
[[ $(systemctl show "$unit" -p MainPID --value) == "$pid" ]]
echo 'FOX TOMO I VISIBLE · acceso a libro y tablero · sin reiniciar Laberinto ni gateway'
