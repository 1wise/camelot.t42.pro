#!/usr/bin/env python3
"""
Generador determinista de RAG formativos · Trending / Avatar
v0.2 · 2026-12-28

Correcciones de la revisión María v0.1:
- Rutas explícitas por CLI.
- Validación estricta del Atlas antes de escribir.
- IDs distintos por tipo (mantenimiento / alerta).
- Cruces transversales reales entre disciplinas.
- Estados "desconocido" o hipotéticos explícitos.
- Manifiesto con hashes reales.
"""

import argparse
import json
import hashlib
import sys
from pathlib import Path

ATLAS_REVISION = "81df00ca87cc54decaca58a013abca5211271adc"
FECHA = "2026-12-28"
FORMATO = "fox-guild.trending-rag.v1"
VERSION = "0.2"

def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

def sha256_text(data: str) -> str:
    return sha256_bytes(data.encode("utf-8"))

def validar_atlas(linux: dict, alertas: dict) -> list:
    errores = []
    disciplinas = ["datos", "sistemas", "monitorizacion", "analisis_riesgos"]

    if len(linux.get("piezas", [])) != 144:
        errores.append(f"Mantenimiento: esperadas 144 piezas, hay {len(linux.get('piezas', []))}")
    if len(alertas.get("avisos", [])) != 144:
        errores.append(f"Alertas: esperadas 144 avisos, hay {len(alertas.get('avisos', []))}")

    for disc in disciplinas:
        n_linux = sum(1 for p in linux.get("piezas", []) if p.get("disciplina") == disc)
        n_alert = sum(1 for a in alertas.get("avisos", []) if a.get("disciplina") == disc)
        if n_linux != 36:
            errores.append(f"Mantenimiento {disc}: esperadas 36, hay {n_linux}")
        if n_alert != 36:
            errores.append(f"Alertas {disc}: esperadas 36, hay {n_alert}")

    codigos_linux = [p.get("codigo") for p in linux.get("piezas", [])]
    codigos_alert = [a.get("codigo") for a in alertas.get("avisos", [])]
    if len(set(codigos_linux)) != len(codigos_linux):
        errores.append("Códigos de mantenimiento duplicados")
    if len(set(codigos_alert)) != len(codigos_alert):
        errores.append("Códigos de alertas duplicados")

    for doc, nombre in ((linux, "mantenimiento"), (alertas, "alertas")):
        if "atlasRevision" in doc and doc["atlasRevision"] != ATLAS_REVISION:
            errores.append(f"{nombre}: atlasRevision distinta de {ATLAS_REVISION}")

    return errores

def generar_entrada(codigo: str, titulo: str, disciplina: str, tipo: str) -> dict:
    plantillas = {
        ("datos", "mantenimiento"): f"Verificación de integridad y procedencia de {titulo}",
        ("datos", "alerta"): f"Contraste de evidencia y fuentes en {titulo}",
        ("sistemas", "mantenimiento"): f"Ciclo de vida, redundancia y sucesión de {titulo}",
        ("sistemas", "alerta"): f"Dependencia y configuración crítica en {titulo}",
        ("monitorizacion", "mantenimiento"): f"Cobertura y retención de señales en {titulo}",
        ("monitorizacion", "alerta"): f"Umbral, silencio y confirmación en {titulo}",
        ("analisis_riesgos", "mantenimiento"): f"Control y plan de continuidad de {titulo}",
        ("analisis_riesgos", "alerta"): f"Exposición y respuesta proporcional en {titulo}",
    }
    patron = plantillas.get((disciplina, tipo), f"Patrón formativo sobre {titulo}")

    return {
        "id": f"{disciplina[:3]}-{tipo[:3]}-{codigo.lower()}",
        "codigoReferencia": codigo,
        "tituloReferencia": titulo,
        "disciplina": disciplina,
        "tipo": tipo,
        "patron": patron,
        "estado": "desconocido",
        "notaEstado": "Hipótesis didáctica; no hay escenario sellado que lo determine.",
        "preguntasFormativas": [
            f"¿Qué observación directa confirma o descarta el patrón asociado a {codigo}?",
            "¿Qué permanece desconocido y requiere cotejo adicional?"
        ],
        "canalMantenimiento": None,
        "licencia": "CC BY 4.0",
        "atribucion": "Aportación original formativa Avatar/Trending",
        "ambito": "ficticio-formativo"
    }

def generar_disciplina(piezas: list, tipo: str, disciplina: str) -> dict:
    entradas = []
    for p in piezas:
        if p.get("disciplina") == disciplina:
            titulo = p.get("nombre") or p.get("titulo", "")
            entradas.append(generar_entrada(p["codigo"], titulo, disciplina, tipo))
    return {
        "formato": FORMATO,
        "id": f"rag-{disciplina}-{tipo}",
        "disciplina": disciplina,
        "tipoFuente": tipo,
        "atlasRevision": ATLAS_REVISION,
        "generadorVersion": VERSION,
        "fecha": FECHA,
        "total": len(entradas),
        "entradas": entradas
    }

def generar_transversal() -> dict:
    cruces = [
        {
            "id": "trans-crit001-linux037",
            "codigos": ["CRIT-001", "LINUX-037"],
            "disciplinas": ["datos", "sistemas"],
            "relacion": "Integridad de copia (datos) frente a ciclo LTS del kernel (sistemas): contraste de evidencia documental y sucesión de componente.",
            "preguntas": [
                "¿La verificación de integridad de la copia depende del estado de mantenimiento del kernel?",
                "¿Qué permanece desconocido sobre la relación entre ambas?"
            ]
        },
        {
            "id": "trans-crit037-linux001",
            "codigos": ["CRIT-037", "LINUX-001"],
            "disciplinas": ["sistemas", "datos"],
            "relacion": "Alerta de sistemas frente a pieza de datos (PostgreSQL): contraste entre dependencia de servicio y procedencia de la evidencia.",
            "preguntas": [
                "¿Qué observación independiente relaciona la alerta con el estado del almacén de datos?",
                "¿Qué no se puede afirmar sin cotejo adicional?"
            ]
        }
    ]
    entradas = []
    for c in cruces:
        entradas.append({
            "id": c["id"],
            "codigos": c["codigos"],
            "disciplinas": c["disciplinas"],
            "patron": c["relacion"],
            "estado": "desconocido",
            "notaEstado": "Hipótesis didáctica de contraste; no infiere hechos.",
            "preguntasFormativas": c["preguntas"],
            "canalMantenimiento": None,
            "licencia": "CC BY 4.0",
            "atribucion": "Aportación original formativa Avatar/Trending",
            "ambito": "ficticio-formativo"
        })
    return {
        "formato": FORMATO,
        "id": "rag-transversal",
        "atlasRevision": ATLAS_REVISION,
        "generadorVersion": VERSION,
        "fecha": FECHA,
        "total": len(entradas),
        "entradas": entradas
    }

def main():
    parser = argparse.ArgumentParser(description="Generador RAG formativos v0.2")
    parser.add_argument("--atlas-mantenimiento", required=True, type=Path)
    parser.add_argument("--atlas-alertas", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()

    with open(args.atlas_mantenimiento, encoding="utf-8") as f:
        linux = json.load(f)
    with open(args.atlas_alertas, encoding="utf-8") as f:
        alertas = json.load(f)

    errores = validar_atlas(linux, alertas)
    if errores:
        print("ERROR: Atlas no válido:", file=sys.stderr)
        for e in errores:
            print(f"  - {e}", file=sys.stderr)
        sys.exit(1)

    args.out.mkdir(parents=True, exist_ok=True)

    hash_linux = sha256_bytes(args.atlas_mantenimiento.read_bytes())
    hash_alertas = sha256_bytes(args.atlas_alertas.read_bytes())

    disciplinas = ["datos", "sistemas", "monitorizacion", "analisis_riesgos"]
    archivos = {}

    for disc in disciplinas:
        for tipo, piezas in (("mantenimiento", linux["piezas"]), ("alerta", alertas["avisos"])):
            rag = generar_disciplina(piezas, tipo, disc)
            nombre = f"rag-{disc}-{tipo}.json"
            path = args.out / nombre
            contenido = json.dumps(rag, ensure_ascii=False, indent=2) + "\n"
            path.write_text(contenido, encoding="utf-8")
            archivos[nombre] = {
                "sha256": sha256_text(contenido),
                "bytes": len(contenido.encode("utf-8"))
            }

    transversal = generar_transversal()
    path_t = args.out / "rag-transversal.json"
    contenido_t = json.dumps(transversal, ensure_ascii=False, indent=2) + "\n"
    path_t.write_text(contenido_t, encoding="utf-8")
    archivos["rag-transversal.json"] = {
        "sha256": sha256_text(contenido_t),
        "bytes": len(contenido_t.encode("utf-8"))
    }

    generador_bytes = Path(__file__).read_bytes()
    manifest = {
        "formato": "fox-guild.trending-manifest.v1",
        "generador": "generador_rag.py",
        "version": VERSION,
        "generadorSha256": sha256_bytes(generador_bytes),
        "atlasRevision": ATLAS_REVISION,
        "fecha": FECHA,
        "entradas": {
            "mantenimiento": {
                "path": str(args.atlas_mantenimiento),
                "sha256": hash_linux
            },
            "alertas": {
                "path": str(args.atlas_alertas),
                "sha256": hash_alertas
            }
        },
        "archivos": archivos
    }
    path_m = args.out / "manifest.json"
    contenido_m = json.dumps(manifest, ensure_ascii=False, indent=2) + "\n"
    path_m.write_text(contenido_m, encoding="utf-8")

    print(f"OK: generado en {args.out}")
    print(f"Archivos RAG: {len(archivos)}")
    print(f"Manifiesto: {path_m}")

if __name__ == "__main__":
    main()
