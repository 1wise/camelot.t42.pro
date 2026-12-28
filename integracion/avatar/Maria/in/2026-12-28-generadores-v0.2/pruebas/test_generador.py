#!/usr/bin/env python3
"""Pruebas mínimas para generador v0.2."""
import json
import subprocess
import tempfile
from pathlib import Path

def test_determinismo():
    with tempfile.TemporaryDirectory() as d1, tempfile.TemporaryDirectory() as d2:
        base_cmd = [
            "python3", "generador_rag.py",
            "--atlas-mantenimiento", "../top144-linux-mantenimiento.json",
            "--atlas-alertas", "../top144-alertas-criticas.json",
        ]
        subprocess.check_call(base_cmd + ["--out", d1])
        subprocess.check_call(base_cmd + ["--out", d2])
        for p in Path(d1).glob("*.json"):
            assert p.read_bytes() == (Path(d2) / p.name).read_bytes()
    print("PASS: determinismo")

def test_validacion_negativa():
    with tempfile.TemporaryDirectory() as tmp:
        linux = json.loads(Path("../top144-linux-mantenimiento.json").read_text())
        linux["piezas"].append(linux["piezas"][0].copy())
        path = Path(tmp) / "linux-malo.json"
        path.write_text(json.dumps(linux))
        r = subprocess.run([
            "python3", "generador_rag.py",
            "--atlas-mantenimiento", str(path),
            "--atlas-alertas", "../top144-alertas-criticas.json",
            "--out", tmp
        ], capture_output=True)
        assert r.returncode != 0
    print("PASS: validación negativa")

if __name__ == "__main__":
    test_determinismo()
    test_validacion_negativa()
    print("Todas las pruebas OK")
