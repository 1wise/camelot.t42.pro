#!/usr/bin/env python3
"""Cierre reproducible de Avatar v0.2 (María, 2026-12-28).
Valida la revisión exacta y publica sólo una salida nueva conforme al manifiesto.
No cambia el generador original, no usa red ni modelos, no despliega servicios.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ATLAS_MANT = "603a737ad9dc7110ca766ab23beb62886a6543ab729a5c6238b1566dd25f2da2"
ATLAS_ALERTAS = "e8a41129eb511dee6683ee569aec6f3f68267e889cced0d0b059265693f0ca82"
GENERADOR = "4437450aa507386876788842eb31d2efcbc4e31f1c6f4fde73702afe5839aee0"
REFERENCIA = "91105482ef6fa4eb9d123f35be17e8e925b192bf98c7a2b8efae596c392c996c"
DIRECTORIO = Path(__file__).resolve().parent
VERSION = DIRECTORIO.parent / "in" / "2026-12-28-generadores-v0.2"
REF = DIRECTORIO / "2026-12-28-v0.2-manifiesto-reproducido.json"

def sha(data):
    return hashlib.sha256(data).hexdigest()

def verificado(path, esperado, nombre):
    data = path.read_bytes()
    if sha(data) != esperado:
        raise ValueError(f"{nombre}: SHA-256 distinto del anclado; no se genera nada.")
    return data

def generar(args):
    mant = verificado(args.atlas_mantenimiento, ATLAS_MANT, "Atlas mantenimiento")
    alerts = verificado(args.atlas_alertas, ATLAS_ALERTAS, "Atlas alertas")
    script = verificado(args.generador, GENERADOR, "Generador Avatar v0.2")
    esperado = json.loads(verificado(args.manifiesto, REFERENCIA, "Manifiesto de revisión"))
    if args.out.exists() or args.out.is_symlink():
        raise ValueError("La salida ya existe; indica una carpeta nueva.")
    destino = args.out.resolve()
    if not destino.parent.is_dir():
        raise ValueError("El directorio padre de salida debe existir.")
    with tempfile.TemporaryDirectory(prefix=".avatar-v02-", dir=destino.parent) as temp:
        base = Path(temp)
        trabajo = base / "run"
        trabajo.mkdir()
        (base / "top144-linux-mantenimiento.json").write_bytes(mant)
        (base / "top144-alertas-criticas.json").write_bytes(alerts)
        (trabajo / "generador_rag.py").write_bytes(script)
        salida = base / "salida"
        run = subprocess.run([
            sys.executable, "-I", "-S", "generador_rag.py",
            "--atlas-mantenimiento", "../top144-linux-mantenimiento.json",
            "--atlas-alertas", "../top144-alertas-criticas.json",
            "--out", str(salida),
        ], cwd=trabajo, env={"LANG": "C.UTF-8", "LC_ALL": "C.UTF-8"},
            capture_output=True, text=True, timeout=30, check=True)
        real = json.loads((salida / "manifest.json").read_bytes())
        if real != esperado:
            raise ValueError("Manifiesto regenerado distinto de la referencia revisada.")
        if set(p.name for p in salida.iterdir()) != set(esperado["archivos"]) | {"manifest.json"}:
            raise ValueError("Faltan archivos o hay archivos inesperados.")
        for nombre, info in esperado["archivos"].items():
            data = (salida / nombre).read_bytes()
            if sha(data) != info["sha256"] or len(data) != info["bytes"]:
                raise ValueError(f"Salida alterada: {nombre}")
        # Ninguna salida previa se elimina o reemplaza.
        if destino.exists() or destino.is_symlink():
            raise ValueError("La salida apareció durante la verificación; no se reemplaza.")
        os.rename(salida, destino)
    print(f"RAG Avatar v0.2 verificado: 288 registros + 2 cruces; 9 RAG y manifiesto en {destino}")

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--atlas-mantenimiento", required=True, type=Path)
    p.add_argument("--atlas-alertas", required=True, type=Path)
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--generador", type=Path, default=VERSION / "generador_rag.py")
    p.add_argument("--manifiesto", type=Path, default=REF)
    args = p.parse_args()
    try:
        generar(args)
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())
