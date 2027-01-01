# T42 3.1 RC1 — Mariane, refuerzo formativo y Erudito

Esta actualización conserva la narrativa, el seguimiento de la forja, las pruebas deterministas y las VM. Se puede instalar desde la primera 3.1 RC1 o desde la misma RC1 con seguimiento de forja ya activo. No reinicia la pasarela SSH ni las VM. **Terminar la forja visible, guardar y cerrar la partida y el PTY antes de instalar**: la comprobación del gateway no basta para detectar una consulta narrativa anterior. El servicio narrativo se reinicia.

- Las consultas normales de Mariane incorporan contraste, hipótesis alternativas e incertidumbre. Una breve analogía puede inspirarse en AlaWise y FOX, sin otra inferencia. FOX consulta sólo el Observatorio público y AlaWise sólo su edición validada; la misma disciplina se comparte entre consultas mediante caché breve. Si una biblioteca falta, el cotejo sigue. En modos con corpus analítico explícitamente aislado, el refuerzo documental se ofrece como enlace separado, no mezcla los textos en el corpus seleccionado. Puck y Miniyo conservan sus roles; no se envían estos corpus a una API global.
- Las sugerencias de estudio son identificadores, títulos, editor y huella de registros existentes: enlaces directos a fichas de FOX Malapinta. No son hechos del expediente ni respuestas. La rúbrica de desarrollo de parches concede hasta 4 puntos de autoevaluación local por ficha (comprensión, contraste, corrección, verificación). El punto no se obtiene por visitar un enlace. No se certifican conocimientos por las casillas.
- Entre jornadas, después de una recreación confirmada y antes de continuar, examen voluntario de 5 preguntas sobre fundamentos de la disciplina saliente y contraste transversal. El orden de opciones varía mecánicamente; la corrección usa una clave fija. La primera entrega local vale hasta 5 puntos de Erudito y muestra qué repasar. No hay temporizador, ni límite de sesiones, ni bloqueo por nota. Es un primer banco de fundamentos, no una prueba adaptativa de recuerdo de cada ficha concreta.
- Los resultados de Erudito son locales, distinguibles de las gemas y de los resultados de juego, no constituyen acreditación ni son decisiones sobre personas. La futura revisión docente y el examen particular por dossier necesitan rúbricas y preguntas verificadas de cada caso.
- El antiguo endpoint anecdoteOnly se conserva por compatibilidad con clientes anteriores; la interfaz nueva ya no solicita esa inferencia aparte.
- Verificación: `forgeProgressVersion=tracked-recreation-v1` y `marianeOrientationVersion=erudito-study-v1` en `/api/health`. Pruebas locales con motores y corpus simulados, no una certificación del rendimiento de Excalibur.

Instalación únicamente en Camelot, con /srv montado, sin partidas o consultas abiertas:

```sh
sudo bash Maria/out/2027-01-01-mariane-erudito/apply.sh --apply
```
