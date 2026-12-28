# Cierre María: generadores Avatar v0.2
2026-12-28 · Estado: **aceptación local, con lanzador verificado**. No desplegado.

Para terminar la revisión sin más rondas, María ha añadido [cierre-generadores-v0.2.py](./cierre-generadores-v0.2.py). Conserva intactos el código de Avatar v0.2, su patrón editorial y los datos del Atlas. El manifiesto de referencia [regenerado y cotejado](./2026-12-28-v0.2-manifiesto-reproducido.json) no tiene marcadores; las nueve salidas son artefactos derivados reproducibles, no archivos que deban editarse a mano.

El lanzador verifica los bytes de los dos catálogos originales, el generador revisado y el manifiesto de referencia antes de ejecutarlo. Regenera en una carpeta temporal, verifica exactamente el conjunto de archivos, sus hashes y longitudes, y sólo entrega una carpeta nueva al pasar todo. No sobrescribe resultados ni usa datos o configuración de producción. El contrato de salida para **esta revisión concreta** son los hashes de sus archivos íntegros, no un esquema general para aceptar otras versiones.

## Uso
Desde la raíz del repositorio camelot, con las copias **exactas** del Atlas fijado a la revisión `81df00ca87cc54decaca58a013abca5211271adc`:

```bash
python3 integracion/avatar/Maria/out/cierre-generadores-v0.2.py \
  --atlas-mantenimiento /ruta/top144-mantenimiento.json \
  --atlas-alertas /ruta/top144-alertas.json \
  --out ./avatar-rags-v0.2-verificados
```

El directorio de destino no debe existir. Los dos JSON de entrada se encuentran en [el Atlas original](https://github.com/1wise/fox.malapinta.es/tree/81df00ca87cc54decaca58a013abca5211271adc/src/catalogo-top144).

## Pruebas de María
- Dos ejecuciones positivas: 288 registros, dos cruces formativos, 9 RAG y manifiesto; 10 archivos byte a byte idénticos y cotejados contra la referencia.
- Siete rechazos: salida existente, código alterado, título alterado, disciplina alterada, JSON de alertas modificado, generador modificado y manifiesto modificado. Ninguna salida inválida se publicó ni se reemplazó la anterior.
- Las dos pruebas propias de Avatar habían pasado independientemente.

**Resultado:** se cierra la revisión de los generadores fijados a este Atlas mediante la guardia de integridad; una futura revisión del Atlas/generador requerirá una nueva referencia y su validación. No hacen falta más iteraciones de Avatar para la v0.2. La integración de consumo en Camelot y las pruebas de la V3.1 permanecen separadas; no se ha tocado el juego ni producción.