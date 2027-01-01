#!/usr/bin/env python3
"""Preserve npm's installed platform metadata; reject changes in the dependency graph."""
from pathlib import Path
import copy
import json
import re
import sys

OLD = "3.0.0-rc.1"
NEW = "3.1.0-rc.1"

def prepare(live_path, release_path, output_path):
    raw = Path(live_path).read_text(encoding="utf-8")
    live = json.loads(raw)
    release = json.loads(Path(release_path).read_text(encoding="utf-8"))
    expected = copy.deepcopy(release)
    if release.get("version") != NEW or release["packages"][""].get("version") != NEW:
        raise ValueError("Versión del lock de publicación inesperada")
    if live.get("version") != OLD or live["packages"][""].get("version") != OLD:
        raise ValueError("Versión del lock de producción inesperada")
    expected["version"] = OLD
    expected["packages"][""]["version"] = OLD
    if {k:v for k,v in live.items() if k!="packages"} != {k:v for k,v in expected.items() if k!="packages"}:
        raise ValueError("Metadatos raíz del lock diferentes")
    lp, ep = live["packages"], expected["packages"]
    if set(lp) != set(ep):
        raise ValueError("El conjunto de paquetes difiere")
    changed = 0
    for name in sorted(lp):
        a,b = lp[name],ep[name]
        if a == b:
            continue
        # Only optional architecture-specific packages can vary in npm dev/libc metadata.
        if not (name and a.get("optional") is True and b.get("optional") is True and
                b.get("os") and b.get("cpu")):
            raise ValueError("Paquete no equivalente: "+name)
        keys = {k for k in a.keys()|b.keys() if (k in a)!=(k in b) or a.get(k)!=b.get(k)}
        if keys - {"dev","libc"}:
            raise ValueError("Dependencia no equivalente: "+name+" ("+", ".join(sorted(keys))+")")
        if "dev" in keys and any("dev" in v and type(v["dev"]) is not bool for v in (a,b)):
            raise ValueError("Marca dev inválida: "+name)
        if "libc" in keys:
            if "libc" in a and "libc" in b:
                raise ValueError("ABI libc incompatible: "+name)
            for v in (a,b):
                if "libc" in v and (not isinstance(v["libc"],list) or not v["libc"] or any(x not in ("glibc","musl") for x in v["libc"])):
                    raise ValueError("ABI libc inválida: "+name)
        changed += 1
    # Upgrade only the two root version fields; preserve all other bytes and dependency metadata.
    out, n = re.subn(r'("version"\s*:\s*)"3\.0\.0-rc\.1"', lambda m:m.group(1)+'"'+NEW+'"', raw)
    wanted = copy.deepcopy(live)
    wanted["version"] = NEW
    wanted["packages"][""]["version"] = NEW
    if n != 2 or json.loads(out) != wanted:
        raise ValueError("La versión raíz no se pudo actualizar de forma aislada")
    Path(output_path).write_text(out, encoding="utf-8")
    print(f"Lock compatible · {changed} variaciones locales dev/libc conservadas · sin reinstalar dependencias")

if __name__ == "__main__":
    try:
        prepare(*sys.argv[1:])
    except (ValueError, KeyError, TypeError, OSError) as exc:
        print("LOCK NO COMPATIBLE: "+str(exc),file=sys.stderr)
        raise SystemExit(1)
