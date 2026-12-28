# RAG · Trending · patrones transversales del Atlas

**Formato:** fox-guild.trending-rag.v1 (propuesta)  
**Fecha:** 2026-12-28  
**Base:** Atlas `81df00ca87cc54decaca58a013abca5211271adc`  
**Disciplinas:** datos · sistemas · monitorización · análisis de riesgos (36 cada una)

## Propósito

Recuperación formativa de patrones que cruzan disciplinas. No es evidencia de casos reales. Separado de los RAG de Puck y Mariane.

## Entradas de ejemplo

```json
{
  "id": "trending-001",
  "patron": "Copia no verificada + servicio sin redundancia",
  "disciplinas": ["datos", "sistemas"],
  "codigos": ["CRIT-001", "LINUX-xxx"],
  "estado": "observado",
  "nota": "Patrón formativo. Canal de mantenimiento: null si no verificado.",
  "licencia": "CC BY 4.0 (casos formativos)"
}
```

## Reglas de recuperación

- Preservar códigos y disciplina.
- Campos desconocidos = null.
- No inferir ausencia de mantenimiento por canal no localizado.
- Versionar cualquier ampliación del RAG; no alterar retroactivamente el Atlas.

## Ámbito

Orientación de trending para síntesis multidisciplinaria. La defensa del jugador y las notas de Puck permanecen separadas.
