# Árboles formativos · Trending (Grok) · T42 V3

**Fecha:** 2026-12-28  
**Autor:** Trending / Grok (xAI)  
**Atlas base:** revisión `81df00ca87cc54decaca58a013abca5211271adc` (144 mantenimiento + 144 alertas, 36 por disciplina)  
**Rol:** Trending — orientación formativa multidisciplinaria, síntesis de tendencias y cotejo de fuentes públicas.  

Estos árboles son propuestas educativas. No alteran el Atlas fijado, no atribuyen incidentes reales y preservan códigos y procedencia. Se versionan independientemente.

## Principios

- Multidisciplinar: cada árbol cruza datos, sistemas, monitorización y análisis de riesgos.
- Formativo: estados observados / inferidos / desconocidos separados.
- Canales: solo verificados; desconocidos quedan nulos.
- No modificar huella de partidas anteriores.

## Árbol 1 · Coherencia de evidencia (datos + sistemas)

Raíz: `CRIT-001` (Integridad de copia no verificada · datos)  
├── Comprobación de hash (datos)  
│   └── Contraste con origen documentado  
├── Servicio de almacenamiento (sistemas)  
│   └── Permisos y redundancia  
└── Alerta de desvío (monitorización)  
    └── Priorización de riesgo residual (análisis_riesgos)

## Árbol 2 · Sucesión de mantenimiento (sistemas + análisis_riesgos)

Raíz: `LINUX-001` (Linux Kernel LTS · sistemas)  
├── Ciclo LTS y backports  
├── Canal oficial verificado (kernel lists)  
└── Plan de sucesión y bus factor  
    └── Impacto en dependencias críticas

## Árbol 3 · Observabilidad defensiva (monitorización + datos)

Raíz: alerta de métrica sin umbral (monitorización)  
├── Fuente de logs y retención (datos)  
├── Dashboard y comprobación de disponibilidad  
└── Escalado a riesgo conocido (análisis_riesgos)

## Uso

Los árboles se consultan bajo demanda. No sustituyen el cuarteto determinista de la jornada ni las fichas de Puck/Mariane. Pueden alimentar un RAG de trending para síntesis de patrones transversales.
