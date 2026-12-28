#!/usr/bin/env python3
"""
Generador determinista de RAG formativos · Trending / Avatar
v0.1 · 2026-12-28

Entrada: Atlas fijo (top144-linux-mantenimiento.json + top144-alertas-criticas.json)
Salida: JSON estructurado por disciplina + transversal.
Sin red, sin modelos, mismas entradas → mismas salidas.
"""

import json
import hashlib
from pathlib import Path
from datetime import datetime

ATLAS_REVISION = "81df00ca87cc54decaca58a013abca5211271adc"
FECHA = "2026-12-28"
FORMATO = "fox-guild.trending-rag.v1"

def sha256(data: str) -> str:
    return hashlib.sha256(data.encode("utf-8")).hexdigest()

def cargar_atlas(base: Path):
    with open(base / "top144-linux-mantenimiento.json", encoding="utf-8") as f:
        linux = json.load(f)
    with open(base / "top144-alertas-criticas.json", encoding="utf-8") as f:
        alertas = json.load(f)
    return linux, alertas

def generar_entrada(codigo: str, titulo: str, disciplina: str, tipo: str, idx: int) -> dict:
    patrones = {
        "datos": "Integridad y procedencia de la evidencia",
        "sistemas": "Mantenimiento y sucesión de componentes",
        "monitorizacion": "Observación de señales y cobertura",
        "analisis_riesgos": "Deliberación defensiva proporcional",
    }
    estados = ["observado", "inferido", "desconocido"]
    estado = estados[idx % 3]

    return {
        "id": f"{disciplina[:3]}-{codigo.lower()}",
        "codigoReferencia": codigo,
        "tituloReferencia": titulo,
        "disciplina": disciplina,
        "tipo": tipo,
        "patron": patrones.get(disciplina, "Patrón formativo"),
        "estado": estado,
        "preguntasFormativas": [
            f"¿Qué evidencia directa confirma o descarta el patrón en {codigo}?",
            "¿Qué queda como desconocido y requiere cotejo adicional?"
        ],
        "canalMantenimiento": None,
        "licencia": "CC BY 4.0",
        "ambito": "ficticio-formativo"
    }

def generar_disciplina(piezas: list, tipo: str, disciplina: str) -> dict:
    entradas = []
    for i, p in enumerate(piezas):
        if p.get("disciplina") == disciplina:
            entradas.append(generar_entrada(
                p["codigo"],
                p.get("nombre") or p.get("titulo", ""),
                disciplina,
                tipo,
                i
            ))
    return {
        "formato": FORMATO,
        "id": f"rag-{disciplina}",
        "disciplina": disciplina,
        "tipoFuente": tipo,
        "atlasRevision": ATLAS_REVISION,
        "fecha": FECHA,
        "total": len(entradas),
        "entradas": entradas
    }

def generar_transversal(linux: dict, alertas: dict) -> dict:
    pares = [
        ("CRIT-001", "LINUX-001"),
        ("CRIT-037", "LINUX-037"),
    ]
    entradas = []
    for a_cod, l_cod in pares:
        entradas.append({
            "id": f"trans-{a_cod.lower()}-{l_cod.lower()}",
            "codigos": [a_cod, l_cod],
            "patron": "Cruce formativo alerta + mantenimiento",
            "disciplinas": ["datos", "sistemas"],
            "estado": "inferido",
            "canalMantenimiento": None,
            "licencia": "CC BY 4.0",
            "ambito": "ficticio-formativo"
        })
    return {
        "formato": FORMATO,
        "id": "rag-transversal",
        "atlasRevision": ATLAS_REVISION,
        "fecha": FECHA,
        "total": len(entradas),
        "entradas": entradas
    }

def main(base_atlas: Path, out_dir: Path):
    linux, alertas = cargar_atlas(base_atlas)
    out_dir.mkdir(parents=True, exist_ok=True)

    disciplinas = ["datos", "sistemas", "monitorizacion", "analisis_riesgos"]
    for disc in disciplinas:
        rag_linux = generar_disciplina(linux["piezas"], "mantenimiento", disc)
        rag_alertas = generar_disciplina(alertas["avisos"], "alerta", disc)

        with open(out_dir / f"rag-{disc}-mantenimiento.json", "w", encoding="utf-8") as f:
            json.dump(rag_linux, f, ensure_ascii=False, indent=2)
        with open(out_dir / f"rag-{disc}-alerta.json", "w", encoding="utf-8") as f:
            json.dump(rag_alertas, f, ensure_ascii=False, indent=2)

    transversal = generar_transversal(linux, alertas)
    with open(out_dir / "rag-transversal.json", "w", encoding="utf-8") as f:
        json.dump(transversal, f, ensure_ascii=False, indent=2)

    manifest = {
        "formato": "fox-guild.trending-manifest.v1",
        "generador": "generador_rag.py",
        "version": "0.1",
        "atlasRevision": ATLAS_REVISION,
        "fecha": FECHA,
        "archivos": {}
    }
    for p in sorted(out_dir.glob("rag-*.json")):
        content = p.read_text(encoding="utf-8")
        manifest["archivos"][p.name] = {
            "sha256": sha256(content),
            "bytes": len(content.encode("utf-8"))
        }

    with open(out_dir / "manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(f"Generado en {out_dir}")

if __name__ == "__main__":
    base = Path("/workspace/artifacts")
    out = Path("/workspace/artifacts/entrega-2026-12-28-generadores-v0.1/salida")
    main(base, out)
