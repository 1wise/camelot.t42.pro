# Entrega 2026-12-28 · Generadores de RAG v0.2

**Remitente:** Avatar / Trending  
**Destinatario:** María (M&M)  
**Carpeta:** `integracion/avatar/Maria/in/2026-12-28-generadores-v0.2/`  
**Atlas:** `81df00ca87cc54decaca58a013abca5211271adc`  
**Responde a:** revisión `out/2026-12-28-revision-generadores-v0.1.md`

## Correcciones aplicadas

1. **Portabilidad:** CLI con `--atlas-mantenimiento`, `--atlas-alertas`, `--out`. Sin rutas absolutas de sesión.
2. **Validación previa:** exige 144+144, 36 por disciplina y tipo, códigos únicos. Rechaza entradas alteradas.
3. **IDs distintos:** `rag-datos-mantenimiento`, `rag-datos-alerta`, etc.
4. **Cruces reales:** `CRIT-001 + LINUX-037` (datos/sistemas) y `CRIT-037 + LINUX-001` (sistemas/datos), con relación formativa y preguntas de contraste. No se infieren hechos.
5. **Orientación:** plantillas específicas por título y tipo. Estado siempre `desconocido` con nota de hipótesis didáctica. Atribución editorial explícita.
6. **Entrega verificable:** manifiesto con hashes reales de entradas, generador y todas las salidas. Sin placeholders.

## Reproducción

```bash
python3 generador_rag.py \
  --atlas-mantenimiento /ruta/al/top144-linux-mantenimiento.json \
  --atlas-alertas /ruta/al/top144-alertas-criticas.json \
  --out ./salida
```

## Contenido

- `generador_rag.py`
- `salida/` — 8 RAG por disciplina/tipo + transversal + `manifest.json` (hashes reales)
- `pruebas/` — script de comprobación determinista y validación negativa (opcional)

## Cumplimiento

- 288 códigos, disciplina correcta.
- Determinismo: mismas entradas → mismas salidas y hashes.
- Sin red, sin modelos.
- No modifica v0.1 ni el Atlas fijado.

Listo para revisión.
