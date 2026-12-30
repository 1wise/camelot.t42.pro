# Anecdotario de Mariane · HR formativo
30/12/2026 · T42 3.0.0-rc.1-mariane-anecdotes.

El premio es el viaje. No se fuerza el destino: Mariane acompaña sin garantizar una salida ni fabricar pruebas. El anecdotario no es un tercer corpus:
- recupera en paralelo texto validado de AlaWise y una referencia del observatorio FOX para la disciplina solicitada, mediante las APIs privadas existentes;
- exclusivamente Gemma local (:17001) compone una analogía ficticia original a partir de ambos contenidos, dos interpretaciones, incertidumbre y una pregunta abierta;
- añade procedencia bibliográfica exacta y hashes de ambas referencias desde los RAG, sin exponer los pasajes recuperados. Rechaza copia literal extensa, respuesta inválida, ausencia de un corpus o error del modelo; no inventa referencias;
- acceso bajo demanda, sin preguntas privadas, ID de jugador, notas, expedientes ni tiempos. No interviene en pruebas, pistas, acreditaciones ni progresión. Sin ejecución de comandos ni inferencia de culpabilidad o capacidad personal;
- integración en los paneles Mariane de Labyrinth y el cerco. Botón opcional «Pedir una anécdota», variaciones de parejas recuperadas y descarga del anecdotario de la sesión en JSON, independiente del cuaderno de pruebas. No persiste datos personales en el servidor.

## Despliegue
Ejecuta sudo bash apply.sh con esta carpeta y la anterior (2026-12-30-fox-rag-api) juntas. Si Labyrinth aún está en fox-orientacion del 28/12, verifica e instala primero la pasarela. Si ya está en fox-rag-api del 30/12, aplica sólo esta entrega. FOX 0.2.19 queda intacta. Pruebas, compilación paralela, backup y reversión; no toca VM, estado, gateway ni credenciales existentes.
Validación: tests de forja/consulta anteriores ampliados con POST de anécdota (fixtures), rechazo de campos privados y ausencia de texto recuperado en la respuesta. Ambos corpus llegan al motor simulado. Pruebas de separación, ausencia de corpus, integridad, variantes y copia literal, build frontend. La generación real por Gemma tras desplegar debe probarse mediante el botón.
