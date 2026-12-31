#!/usr/bin/env bash
# UI-only update, no game service restart or changes to player state.
set -Eeuo pipefail
[[ $(id -u) = 0 && $(hostname -s) = camelot ]] || { echo 'Ejecutar como root en Camelot';exit 1; }
mountpoint -q /srv
here=$(cd "$(dirname "$0")" && pwd);repo=$(realpath "$here/../../..")
(cd "$repo";sha256sum -c "$here/candidate.sha256")
unit=t42-labyrinth-v3-alawise
active=$(systemctl show "$unit" -p WorkingDirectory --value)
[[ "$active" == /opt/t42-labyrinth/* && -d "$active/dist/assets" && -d "$active/node_modules" ]]
health=$(curl -fsS http://127.0.0.1:8054/api/health)
python3 - "$health" <<'PY'
import json,sys
d=json.loads(sys.argv[1]);assert d['ok'] and d['buildId']=='t42-v3.0-rc.1-lectura-limpia-2026-12-30', 'Base de juego inesperada; no se modifica'
PY
pid=$(systemctl show "$unit" -p MainPID --value)
printf '%s  %s\n' 65573d5d1d9131c790e946b359d77626abdf134d6969ddc6b12f7b8ae4c1f75a "$active/src/components/MamaCentralModal.tsx" | sha256sum -c -
for p in src/components/MamaCatedraTab.tsx src/engine/mamaLearningCycle.ts public/mama-catedra-offline.html tests/mama-learning-cycle.test.ts tests/fixtures/mama-student-cycle.json dist/mama-catedra-offline.html;do
 [[ ! -e "$active/$p" && ! -L "$active/$p" ]] || { echo "Ya existe $p, se conserva";exit 1; }
done
work=$(mktemp -d /srv/fox-builds/mama-game.XXXXXX)
chmod 700 "$work"
echo "Candidata aislada: $work"
# Copy only sources needed for build/test; exclude private configs and player/world data.
for p in package.json package-lock.json tsconfig.json vite.config.ts index.html src public assets trees rag tests config.json metadata.json;do
 [[ ! -e "$active/$p" ]] || cp -a "$active/$p" "$work/"
done
# Exclude dynamically served expedientes from candidate public copy.
rm -rf -- "$work/public/expedientes"
ln -s "$active/node_modules" "$work/node_modules"
while read -r h p;do
 mkdir -p "$work/$(dirname "$p")"
 install -m644 "$repo/$p" "$work/$p"
done < "$here/candidate.sha256"
(cd "$work";node --import tsx --test tests/mama-learning-cycle.test.ts; npm run build)
# Validate every referenced bundle before changing entry page; only add immutable new assets.
python3 - "$work/dist" "$active/dist" <<'PY'
from pathlib import Path
import sys,re,hashlib
new,old=map(Path,sys.argv[1:]);idx=(new/'index.html').read_text()
assets=re.findall(r'(?:src|href)="(/assets/[^"]+\.(?:js|css))"',idx)
assert assets,'No hay referencias de bundle'
assert any('Mama Ask-Jeeves' in (new/a.lstrip('/')).read_text() for a in assets if a.endswith('.js'))
for p in (new/'assets').iterdir():
 if not p.is_file() or p.suffix not in ('.js','.css','.jpg','.png','.svg','.webp','.woff','.woff2'):continue
 q=old/'assets'/p.name
 if q.exists() and p.read_bytes()!=q.read_bytes():raise ValueError('Colisión de activo existente: '+p.name)
for a in assets:assert (new/a.lstrip('/')).is_file(),a
assert (new/'mama-catedra-offline.html').is_file()
print('Bundle preparado, activos sin colisiones')
PY
backup=/srv/fox-recovery/patches/mama-game-$(date +%Y%m%d-%H%M%S)
install -d -m700 "$backup"
cp -a "$active/dist/index.html" "$backup/index.html"
cp -a "$active/src/components/MamaCentralModal.tsx" "$backup/MamaCentralModal.tsx"
added=()
swapped=0
rollback(){
 rc=$?;trap - EXIT
 if ((rc));then
  echo "Se restaura únicamente la portada anterior y los ficheros fuente; no se reinicia el juego." >&2
  if ((swapped));then cp -a "$backup/index.html" "$active/dist/.mama-revert-index";mv -f "$active/dist/.mama-revert-index" "$active/dist/index.html";fi
  cp -a "$backup/MamaCentralModal.tsx" "$active/src/components/MamaCentralModal.tsx"
  for p in "${added[@]}";do rm -f -- "$p";done
 fi
 echo "Copia: $backup; candidata: $work"
 exit "$rc"
}
trap rollback EXIT
# Do not remove added immutable bundles even on rollback: clients with new entry may still have them cached.
for p in "$work"/dist/assets/*;do
 [[ -f "$p" ]] || continue
 name=$(basename "$p")
 case "$name" in *.js|*.css|*.jpg|*.png|*.svg|*.webp|*.woff|*.woff2) ;; *) continue;;esac
 if [[ ! -e "$active/dist/assets/$name" ]];then
  install -m644 "$p" "$active/dist/assets/.mama-$name";restorecon "$active/dist/assets/.mama-$name";mv "$active/dist/assets/.mama-$name" "$active/dist/assets/$name"
 fi
done
install -m644 "$work/dist/mama-catedra-offline.html" "$active/dist/mama-catedra-offline.html"
added+=("$active/dist/mama-catedra-offline.html")
restorecon "$active/dist/mama-catedra-offline.html"
while read -r h p;do
 dest="$active/$p";mkdir -p "$(dirname "$dest")"
 if [[ "$p" != src/components/MamaCentralModal.tsx ]];then added+=("$dest");fi
 install -m644 "$repo/$p" "$dest";restorecon "$dest"
done < "$here/candidate.sha256"
install -m644 "$work/dist/index.html" "$active/dist/.mama-new-index";restorecon "$active/dist/.mama-new-index"
mv -f "$active/dist/.mama-new-index" "$active/dist/index.html"
swapped=1
# Validate index and offline artifact by exact bytes locally and through public HTTPS. No inference.
cmp "$active/dist/index.html" <(curl -fsS http://127.0.0.1:8054/)
cmp "$active/dist/mama-catedra-offline.html" <(curl -fsS http://127.0.0.1:8054/mama-catedra-offline.html)
for i in {1..12};do
 if curl -4fsS --max-time 10 https://labyrinth.t42.pro/ >"$work/public-index.verify" && cmp -s "$active/dist/index.html" "$work/public-index.verify";then break;fi;sleep 1
done
cmp "$active/dist/index.html" "$work/public-index.verify"
curl -4fsS --max-time 10 https://labyrinth.t42.pro/mama-catedra-offline.html >"$work/public-offline.verify"
cmp "$active/dist/mama-catedra-offline.html" "$work/public-offline.verify"
[[ $(systemctl show "$unit" -p MainPID --value) = "$pid" ]]
curl -fsS http://127.0.0.1:8054/api/health | python3 -c 'import sys,json;d=json.load(sys.stdin);assert d["ok"];print(d["buildId"])'
echo "MAMA ASK-JEEVES INTEGRADA · frontend actualizado sin reiniciar el juego (PID $pid)"
