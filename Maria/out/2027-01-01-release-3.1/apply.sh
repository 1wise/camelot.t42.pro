#!/usr/bin/env bash
# RC 3.1; apply only after closing the current game/PTY. No VM or gateway restart.
set -Eeuo pipefail
[[ ${1:-} == --apply ]] || { echo "Uso: sudo bash $0 --apply (cerrar partida y terminal primero)"; exit 2; }
[[ $(id -u) == 0 && $(hostname -s) == camelot ]] || { echo 'Sólo root en Camelot'; exit 2; }
mountpoint -q /srv
here=$(cd "$(dirname "$0")" && pwd)
repo=$(realpath "$here/../../..")
(cd "$repo"; sha256sum -c "$here/candidate.sha256"; sha256sum -c "$here/config-reference.sha256")
unit=t42-labyrinth-v3-alawise.service
gateway=t42-camelot-ws-pilot.service
active=$(systemctl show "$unit" -p WorkingDirectory --value)
[[ "$active" == /opt/t42-labyrinth/* && -d "$active/dist/assets" && -d "$active/node_modules" ]]
systemctl is-active --quiet "$unit"
systemctl is-active --quiet "$gateway"
old_health(){ curl -fsS --max-time 5 http://127.0.0.1:8054/api/health | python3 -c 'import sys,json; d=json.load(sys.stdin); assert d["ok"] and d["buildId"]=="t42-v3.0-rc.1-lectura-limpia-2026-12-30" and not d.get("mamaWorldPreparationVersion") and d.get("sceneImageVersion")=="profile-scenes-v1", "Base inesperada; no se toca"'; }
idle(){
  curl -fsS --max-time 5 http://127.0.0.1:8055/healthz | python3 -c 'import sys,json; d=json.load(sys.stdin); assert d["ok"] and d["activeSessions"]==0 and d["pendingConnections"]==0, "Hay conexiones activas o pendientes"' &&
  python3 -c 'import json; assert json.load(open("/var/lib/t42-ws-helper/lease.json"))["phase"]=="idle", "Hay una concesión VM activa"' &&
  [[ $(LC_ALL=C virsh domstate t42-psico-ws) == "shut off" ]]
}
old_health
idle || { echo 'Partida SSH abierta: no se modifica nada.'; exit 1; }
(cd "$active";grep -vE "  package-lock\.json$" "$here/base.sha256" | sha256sum -c -)
lock_before=$(sha256sum "$active/package-lock.json" | cut -d" " -f1)
for p in src/data/mamaWorldIndex.json src/engine/mamaWorldPreparation.ts src/components/MamaWorldPreparationPanel.tsx tests/mama-world-preparation.test.ts; do
  [[ ! -e "$active/$p" && ! -L "$active/$p" ]] || { echo "Ya existe $p"; exit 1; }
done
install -d -m755 /srv/fox-builds /srv/fox-recovery/patches
work=$(mktemp -d /srv/fox-builds/mama-31.XXXXXX)
backup=$(mktemp -d /srv/fox-recovery/patches/mama-31.XXXXXX)
chmod 700 "$work" "$backup"
for p in package.json package-lock.json tsconfig.json vite.config.ts index.html src assets trees rag tests tools deploy integracion Ei config.json metadata.json camelot-ws-gateway.ts; do
  [[ ! -e "$active/$p" ]] || cp -a "$active/$p" "$work/"
done
mkdir -p "$work/public"
rsync -a --exclude='/expedientes/' "$active/public/" "$work/public/"
ln -s "$active/node_modules" "$work/node_modules"
while read -r h p; do
  mkdir -p "$work/$(dirname "$p")"
  install -m644 "$repo/$p" "$work/$p"
done < "$here/candidate.sha256"
python3 "$here/lock-compat.py" "$active/package-lock.json" "$repo/package-lock.json" "$work/package-lock.json"
install -m644 "$repo/config.json" "$work/config.json"
(cd "$work";npm test;npm run build)
python3 - "$work/dist" "$active/dist" <<'PY'
from pathlib import Path
import sys,re
new,old=map(Path,sys.argv[1:]); idx=(new/'index.html').read_text()
assets=re.findall(r'(?:src|href)="(/assets/[^"]+\.(?:js|css))"',idx)
assert assets
assert any('/mama-office/' in (new/a.lstrip('/')).read_text() and 't42-mama-world-intent-v1' in (new/a.lstrip('/')).read_text() for a in assets if a.endswith('.js')), 'Mama Office 3.1 no figura en candidato'
for a in assets: assert (new/a.lstrip('/')).is_file(),a
for p in (new/'assets').iterdir():
 if p.is_file() and (q:=old/'assets'/p.name).exists():assert p.read_bytes()==q.read_bytes(),p.name
print('Bundle completo, sin colisiones')
PY
# Re-check before any source replacement and again before restart.
old_health
idle
(cd "$active";grep -vE "  package-lock\.json$" "$here/base.sha256" | sha256sum -c -)
[[ $(sha256sum "$active/package-lock.json" | cut -d" " -f1) == "$lock_before" ]] || { echo 'El lock cambió durante compilación'; exit 1; }
gw_pid=$(systemctl show "$gateway" -p MainPID --value)
for p in package.json package-lock.json server.ts src/App.tsx src/types/game.ts src/components/LabyrinthTransitionOverlay.tsx src/components/MamaCatedraTab.tsx src/components/Phase2GoView.tsx src/components/MamaCentralModal.tsx tests/mama-learning-cycle.test.ts tests/maria-integration-v3rc.test.ts dist/index.html;do mkdir -p "$backup/$(dirname "$p")";cp -a "$active/$p" "$backup/$p";done
for p in "$work"/dist/assets/*;do
  [[ -f "$p" ]] || continue
  name=$(basename "$p")
  if [[ ! -e "$active/dist/assets/$name" ]];then
    install -m644 "$p" "$active/dist/assets/.scene-$name"
    restorecon "$active/dist/assets/.scene-$name"
    mv "$active/dist/assets/.scene-$name" "$active/dist/assets/$name"
  fi
done
modified=0
restarted=0
rollback(){
 rc=$?;trap - EXIT
 if ((rc && modified));then
  echo 'Revirtiendo sólo código y portada; los datos y VM no se modifican.' >&2
  for p in package.json package-lock.json server.ts src/App.tsx src/types/game.ts src/components/LabyrinthTransitionOverlay.tsx src/components/MamaCatedraTab.tsx src/components/Phase2GoView.tsx src/components/MamaCentralModal.tsx tests/mama-learning-cycle.test.ts tests/maria-integration-v3rc.test.ts dist/index.html;do cp -a "$backup/$p" "$active/$p";done
  rm -f "$active/src/data/mamaWorldIndex.json" "$active/src/engine/mamaWorldPreparation.ts" "$active/src/components/MamaWorldPreparationPanel.tsx" "$active/tests/mama-world-preparation.test.ts"
  if ((restarted));then systemctl restart "$unit" || true;fi
 fi
 echo "Copia: $backup · candidata: $work"
 exit "$rc"
}
trap rollback EXIT
modified=1
while read -r h p;do
  dest="$active/$p";mkdir -p "$(dirname "$dest")"
  if [[ "$p" == package-lock.json ]];then
    install -m644 "$work/package-lock.json" "$dest"
  else
    install -m644 "$repo/$p" "$dest"
  fi
  restorecon "$dest"
done < "$here/candidate.sha256"
idle
# Only the narrative service reloads code. The gateway/VMs are not restarted.
restarted=1
systemctl restart "$unit"
wait_health(){
 for i in {1..30};do
   if curl -fsS --max-time 3 "$@" >"$work/health.verify" 2>/dev/null && python3 -c 'import sys,json;d=json.load(open(sys.argv[1]));assert d["ok"] and d["sceneImageVersion"]=="profile-scenes-v1" and d["mamaWorldPreparationVersion"]=="t42-mama-world-intent-v1" and d["buildId"]=="t42-v3.1.0-rc.1-mama-forja-2027-01-01" and d["version"]=="3.1.0-rc.1"' "$work/health.verify" 2>/dev/null;then return 0;fi
   sleep 1
 done
 return 1
}
wait_health http://127.0.0.1:8054/api/health
install -m644 "$work/dist/index.html" "$active/dist/.scene-new-index"
restorecon "$active/dist/.scene-new-index"
mv -f "$active/dist/.scene-new-index" "$active/dist/index.html"
cmp "$active/dist/index.html" <(curl -fsS http://127.0.0.1:8054/)
wait_health --resolve labyrinth.t42.pro:443:144.217.182.189 https://labyrinth.t42.pro/api/health
for i in {1..15};do
 if curl -4fsS --max-time 8 --resolve labyrinth.t42.pro:443:144.217.182.189 https://labyrinth.t42.pro/ >"$work/index.verify" && cmp -s "$work/index.verify" "$active/dist/index.html";then break;fi
 sleep 1
done
cmp "$work/index.verify" "$active/dist/index.html"
[[ $(systemctl show "$gateway" -p MainPID --value) == "$gw_pid" ]]
echo 'T42 3.1.0-rc.1 ACTIVA · Mama Office dos mesas · sin reiniciar gateway/VM'
