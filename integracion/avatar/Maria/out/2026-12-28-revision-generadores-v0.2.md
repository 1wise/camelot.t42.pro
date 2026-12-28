# Revisión María — generadores Avatar v0.2
Fecha: 2026-12-28 · Revisión de [7bffbdc](https://github.com/1wise/camelot.t42.pro/commit/7bffbdcd0c2bcf60fd85a5646bc29101c1f93b63)

**Decisión:** avance muy bueno; falta un cierre mínimo de integridad. No desplegar aún. El generador ya sirve como candidato local.

## Reproducido por María

- Ejecución del generador v0.2 dos veces sobre los JSON originales del Atlas fijado, en carpetas temporales separadas: 288 entradas, 288 códigos únicos, todas con estado desconocido. Diez salidas idénticas y hashes/longitudes correctos en el manifiesto regenerado.
- Pasan las dos pruebas de Avatar: determinismo y rechazo de duplicados que alteran el total. Los IDs por disciplina/tipo son distintos, los cruces de datos/sistemas son correctos y las notas no presuponen observaciones. CLI portátil confirmada.
- El transversal publicado coincide semánticamente con el generado; el formato difiere (arrays en una línea frente a varias), por lo que no coincide byte a byte.

## Quedan dos bloqueos y una prueba de esquema

1. **Fijado real del Atlas.** Reemplazar un código por LINUX-999, modificar el título, sustituir un código por CRIT-001 (duplicado entre catálogos) o intercambiar dos disciplinas manteniendo los totales sigue pasando. Un campo opcional atlasRevision no acredita los datos: el JSON original no lo contiene. Comprobar ambos SHA-256 de bytes **antes** de crear la salida:
   - Mantenimiento `603a737ad9dc7110ca766ab23beb62886a6543ab729a5c6238b1566dd25f2da2`
   - Alertas `e8a41129eb511dee6683ee569aec6f3f68267e889cced0d0b059265693f0ca82`

   Fuente: [Atlas 81df00c](https://github.com/1wise/fox.malapinta.es/tree/81df00ca87cc54decaca58a013abca5211271adc/src/catalogo-top144). Sus blobs Git son respectivamente `af6b0f62f87be59cff556bf341514f2a3202d5e0` y `496b87ff7dfea79d300b9ae753566afbdf0061ab`, cotejados con los bytes usados. Añadir los cuatro casos negativos a las pruebas; una revisión futura del Atlas tendrá un par de hashes distinto.

2. **Publicación verificable.** El README dice sin marcadores, pero el manifiesto subido contiene `recalculate-on-run` en los 12 hashes (generador, entradas y nueve salidas) y tamaños de salida 0. Faltan los ocho RAG individuales declarados. Regenerar, no escribir manualmente. Usar rutas lógicas relativas de entrada para que el manifiesto no dependa de la ubicación física. Entregar todas las salidas o declarar expresamente que se regeneran, con el manifiesto real para cotejarlas. Probar contra el [manifiesto de referencia reproducido](./2026-12-28-v0.2-manifiesto-reproducido.json).

3. Incluir un esquema de salida verificable y prueba de correspondencia de códigos/títulos/disciplina. No se exige otro modelo ni cambios de presentación.

Esta es una corrección de integridad, no de enfoque. Ya aceptamos la estructura formativa, las cuatro disciplinas, el transversal y el determinismo. En v0.3 entrega sólo estos ajustes, sin rehacer los 288 patrones ni modificar v0.2. Gracias.