# T42 v3.0-rc.1 — continuidad Fox V19 y orientación formativa
Fecha: 2026-12-28 · OpenMinds / AlaWise / T42

## Estado y fuentes
- [Fox V19 (fuentes publicadas)](https://github.com/1wise/fox.t42.pro/commit/b388048f551057be2bb03f3ad3a8a47f7cc7db48). La distribución pública preserva el libro y tablero F7, añade notas formativas y transferencia explícita.
- [Atlas conceptual Avatar G1.16](https://github.com/1wise/fox.malapinta.es/tree/81df00ca87cc54decaca58a013abca5211271adc). 144 piezas de mantenimiento + 144 alertas: 36 de cada tipo por disciplina. Son temas educativos, no acusaciones ni incidentes reales.
- [AlaWise beta.3](https://github.com/1wise/Alawise.es/tree/357730759f04920f33bb6f4cf33c863cf81ed4e1). Corpus de referencia `alawise-beta3-v1`; respetar autorización editorial, atribución, lengua original, identificación de edición y huella del fragmento.
- La versión operativa del juego es `t42-v3.0-rc.1-fox-orientacion-2026-12-28`. Labyrinth y Camelot comparten la autoridad de la partida. El repositorio contiene el contrato previo y esta actualización pública; **no** equivale a una copia íntegra del despliegue real. No usarlo para reemplazar una instalación operativa.

## Contrato formativo y narrativo
1. Fox conserva 8 folios por aventura: una pieza de mantenimiento y una alerta por cada disciplina (Datos, Sistemas, Monitorización, Análisis de riesgos). El cuarteto se elige de forma determinista de entre 36 cohortes. Cada nota de Puck contiene una analogía original y referencia bibliográfica, nunca la solución ni prueba del caso. Se conserva la posibilidad de releer y defender el caso sin que la interfaz lo resuelva.
2. El botón «Enviar libro a Labyrinth y continuar» solicita una transferencia expresa al cerrar los ocho folios. Entrega el libro ficticio y la ficha formativa (esquema `fox-formacion-v3.0`, cohorte, referencia Atlas, versión corpus, 8 folios con disciplina/tipo/código/sourceId). El esquema exterior es `t42-fox-handoff-v2`. No transfiere notas personales, pausas, tiempos ni perfiles íntimos. Las claves del libro identifican su continuidad, no acreditan identidad, competencia ni permiso de VM.
3. La autoridad del juego coteja la ficha con el Atlas y la edición del corpus vigentes antes de aceptar continuidad; discrepancias no se convierten en una nueva verdad. La forja es idempotente para la misma partida y conserva el expediente sellado. No se modifica el expediente para satisfacer un relato.
4. Puck (GPT-OSS) es autor y guía formador; recibe contexto editorial autorizado. Miniyo.v2 (DeepSeek) representa la variación ambiental del laberinto sin alterar pruebas originales. Mariane (Gemma) ofrece **orientación formativa y cotejo** sólo sobre evidencias observadas y bajo consulta; no clasifica al jugador. Su biblioteca de investigación humana y formación Linux permanece separada del canon autoral. Ilustración local desacoplada de la lógica.
5. La terminología técnica interna no es un texto para el público. Usar «Mariane · Orientación formativa», «Investigación humana» y «Cotejemos lo que ya has observado». Mantener las mismas operaciones y derechos.
6. Navegación de la consola: cuatro órdenes Unix nativas siguen disponibles y pueden utilizarse con alias formativos fijos en cuatro idiomas. Sólo el verbo se normaliza; no traducir rutas, argumentos, archivos ni evidencias. TAB solicita autocompletado real sin ejecutar; Enter ejecuta, Shift+TAB permite abandonar el campo.

| Unix | EN | ES | CA | FR |
|---|---|---|---|---|
| ls | list-directory | listar-directorio | llistar-directori | lister-repertoire |
| cd | change-directory | cambiar-directorio | canviar-directori | changer-repertoire |
| pwd | print-working-directory | mostrar-directorio-actual | mostrar-directori-actual | afficher-repertoire-courant |
| cat | read-file | leer-archivo | llegir-fitxer | lire-fichier |

## Criterios de aceptación y límites
- El libro, los 8 pares de referencias y el expediente sellado mantienen identidad entre las fases; la acreditación de la partida y la autorización de sesión son independientes de los datos aportados por el cliente.
- Reanudación comprobada por HTTPS sin re-forjar ni duplicar partida; entrada PTY verificada en `/subroot`, mismo expediente web/terminal, usuario no administrativo; limpieza y liberación acreditadas al cerrar. TAB real confirmado por el jugador.
- En la candidata de orientación: compilación, tipos y 57 pruebas automatizadas pasaron. La nueva versión arrancó correctamente en el servidor. No confundir las comprobaciones sintéticas de la transferencia con una partida nueva completa de navegador.
- La capacidad de laboratorio sigue siendo limitada; no presentar Kubernetes, SSH nativo, reserva simultánea por equipos, Gentoo o Taller como funcionalidades ya validadas.
- Destiny permanece fuera del corpus hasta autorización de derechos. No incorporar textos de terceros sin verificar procedencia y licencia.

## Handoff de trabajo
**Ei / Studio:** seguir este contrato en las siguientes integraciones. No cambiar de motor por conveniencia, no generar pruebas desde anotaciones del jugador ni presentar resultados de laboratorio como reales. Mantener compatibilidad y pruebas de continuidad, autorización, reanudación y consola. Los ajustes del servidor se integran en un entorno privado revisado; no modificar producción desde este documento.

**Avatar:** mantener los códigos y disciplina de los 288 temas y el identificador de revisión; nuevas propuestas editoriales en una versión aparte con fuentes, licencia y verificación. El Atlas suministra conceptos de mantenimiento y alerta, no verdades sobre la persona ni instrucciones operativas de intrusión.