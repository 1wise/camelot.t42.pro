# Mama Office · Dos mesas (propuesta 3.1, preliminar)

**Candidata de desarrollo, no desplegada.** Parte de RC1 con ilustraciones por disciplina (commit `1e51bd2e20d11c913a2fc494d302062d5a33b4d5`). No cambia el default ni los servicios en producción. El profesor prepara el terreno; el alumno juega. No es clasificación clínica, de personalidad o selección laboral.

## Flujo

1. Abrir Mama Office desde la portada o la partida, pestaña Cátedra, «Preparar el próximo mundo». El despacho muestra los cinco ejes de la partida (sólo locales), propone un eje si procede y ofrece Libre, Potenciar cualidades, Trabajar capacidades, Contraste o Human driven.
2. Seleccionar focos del mapa cardinal. Norte Datos, Este Sistemas, Sur Monitorización, Oeste Análisis de riesgos. Se muestran las conexiones de lectura y la nube de etiquetas vinculadas. Se distinguen las etiquetas temáticas de las facetas de procedencia. Se puede exportar/importar una orientación mínima JSON para trabajar con otra persona. No incluye nombres, puntuaciones, soluciones, claves, notas docentes ni datos de navegador.
3. «Usar en próxima forja» guarda sólo esa orientación en la partida actual. El jugador entra o recrea como antes. Tras una forja confirmada la orientación se consume y se vuelve a Libre; en un fallo o reutilización de expediente se conserva.
4. En primera transición se conserva el diálogo de progreso asíncrono; en recreación posterior se presenta el mismo diálogo desde el clic, indeterminado porque el endpoint actual no expone progreso. No permite omitir durante la forja ni usar los controles de juego mediante ratón o teclado; las horas son lógicas y no transcurren por tiempo de cómputo. Tras una respuesta afirmativa se continúa; la ilustración opcional puede seguir desacoplada. No se reenvía automáticamente una mutación (POST) de estado incierto.
5. El servidor valida la selección por esquema y taxonomía; sólo Puck recibe un objetivo construido desde vocabulario oficial. Se retiran los valores de los cinco ejes de la entrada de forja. Miniyo.v2 conserva su ámbito. Guion local formula también una pregunta de reflexión ligada al foco elegido. Nada sustituye las pruebas, la autoridad ni el cuarteto original.
6. Una recreación protegida comprueba que la VM no esté activa antes de forjar y antes de sellar; la reserva de nueva VM y la recreación se excluyen durante su ejecución, se verifica el manifiesto de partida y se evita repetir una forja protegida concurrente. No se toca el ciclo de vida/SSH ni se modifica un disco activo.

## Fuentes verificadas

- Mapa 48 ramas / 67 conexiones: [FOX mapa público](https://github.com/1wise/fox.malapinta.es/blob/822dbe00458cd0b017304063416487d8d5c82cd1/docs/formacion/web/public/mapa.json), blob `5a6e975f50dd36d43865f4591a10b00c56b8db52`, SHA-256 `dcfc224b00f3cdf61ca26dad920467b21f12e44e50e74f1e3d22859ab64ead35`.
- Mechanical Intelligence 1.6.0, 180 etiquetas: [FOX mapa de taxonomía](https://github.com/1wise/fox.malapinta.es/blob/822dbe00458cd0b017304063416487d8d5c82cd1/Avatar/crawler/out/2026-12-31-noc-0.2.29-hardware/data/fox-mechanical-map-v1.6.json), blob `b04b3e2ff3e026dceec02c71245e12cb4a242c44`, SHA-256 `7d7310d5a6a7f0fc87fde1da918d7a5ba3d7f55b289ee6900a8c4aa7fa6cd95d`.
- Proyección de sólo ID, etiqueta, disciplina, obligación, vínculos y procedencia en `src/data/mamaWorldIndex.json`. No se extraen alertas, datos restringidos o textos protegidos. No se inventan ramas/etiquetas.

## Verificación preliminar

```bash
npm ci
npm test
npm run build
```

Tests cubren mapa, etiquetas, oposición, JSON estricto, rechazo de campos ajenos, pregunta de práctica con Guion local, petición simulada a Puck sin valores personales ni transferencia del objetivo a Miniyo, bloqueo VM activa, diálogo durante recreación, invariantes históricos, imágenes y ciclo docente. La validación de UI se ha hecho por renderizado de React; falta prueba interactiva con motores reales y varios equipos antes de desplegar.

## Siguiente incremento, NO implementado aquí

- Distinción de funciones autenticadas profesor/alumno entre equipos y dispositivos. Ahora la separación es por vistas y por contrato exportable, no por privilegio remoto. No se afirma que el juego entero de otros clientes esté suspendido.
- Reutilizar el trabajo asíncrono de forja también en recreaciones, con estado durable, consulta tras desconexión e idempotencia efectiva.
- Reconstrucción selectiva real, no sólo selección de foco: plan privado por rama y dependencias, identificar material ya acreditado, propuesta diferencial y confirmación, conservar crónicas y versiones de evidencias. El almacén actual tiene una autoridad/manifiesto por mundo y no representa todavía el mapa pedagógico como 48 unidades sellables. No conviene prometer o habilitar reemplazar una de ellas hasta tener este contrato y las pruebas correspondientes.
- Integrar el mismo selector en Mama Office autónomo y sincronizar versión del vocabulario con FOX sin modificar orientaciones anteriormente exportadas.
