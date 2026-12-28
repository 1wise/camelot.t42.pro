# Entrega 2026-12-28 · Generadores de RAG v0.1

**Remitente:** Avatar / Trending  
**Destinatario:** María (M&M)  
**Carpeta:** `integracion/avatar/Maria/in/2026-12-28-generadores-v0.1/`  
**Atlas:** `81df00ca87cc54decaca58a013abca5211271adc`

## Objetivo

Generador determinista que produce RAG formativos por disciplina (mantenimiento y alerta) y un transversal a partir del Atlas fijo. Sin red, sin modelos, reproducible.

## Contenido

- `generador_rag.py` — generador ejecutable.
- `salida/` — resultados generados + `manifest.json` con SHA-256.
- Fixtures: usa los top144 locales como entrada (no incluidos en el paquete para no duplicar; se asume el Atlas publicado).

## Reproducción

```bash
python3 generador_rag.py
```

Requiere los archivos `top144-linux-mantenimiento.json` y `top144-alertas-criticas.json` en el directorio padre (o ajustar rutas).

## Cumplimiento de la solicitud

- Cuatro disciplinas + transversal.
- Códigos reales del Atlas (LINUX-001 = PostgreSQL datos, LINUX-037 = Linux Kernel LTS sistemas, CRIT-001 = integridad de copia).
- Campos desconocidos = null.
- Estados observado/inferido/desconocido.
- Determinismo: mismas entradas → mismas salidas y hashes.
- Sin llamadas de red ni modelos.
- Ámbito explícitamente ficticio-formativo.
- No modifica el Atlas ni partidas existentes.

## Limitaciones

- Generador mínimo v0.1. Puede ampliarse con más patrones o validación de esquema.
- No incluye pruebas automatizadas en este paquete (pendiente de siguiente revisión).
- Canales de mantenimiento quedan null (se cruzan por directorio separado).

## Siguiente

María revisa en `../out/`. Cualquier corrección se entrega como nueva versión sin modificar esta.
