# T42 · integración FOX NOC RAG → Labyrinth
2026-12-30 · FOX 0.2.19 / Labyrinth 3.0.0-rc.1-fox-rag-api.
Requiere FOX 0.2.17 o 0.2.18 y Labyrinth fox-orientacion (28/12), instalado en Camelot. Incorpora las mejoras de rendimiento de 0.2.18.

## Contrato
POST http://127.0.0.1:8790/api/v1/labyrinth/rag
Authorization: Bearer (credencial de sistema exclusiva; nunca visible al navegador)
JSON: {"profile":"data|systems|monitor|penetration","purpose":"puck_narrative|mariane_analysis"} (escoger un valor de cada enumeración).
No acepta consulta libre, ID de jugador, credenciales del jugador, URL ni hechos privados.
- Puck: sólo Atlas de formación ficticia; no toca cuarteto, ocho folios, hechos deterministas.
- Mariane: sólo instantánea pública documental del observatorio por disciplina en consulta acreditada; referencia externa no constituye prueba, no altera conclusión ni orígenes acreditados.
- Miniyo.v2: no consulta ni recibe ese contexto.
- AlaWise y los RAG anteriores se conservan. La consulta se hace en paralelo con AlaWise. Si FOX no responde, registra unavailable y sigue sin su contexto.
- Hasta 3 fragmentos / 2100 caracteres de texto por llamada, no es un tope del catálogo. Context JSON y fragmentos con SHA-256, huella de taxonomía, fecha de instantánea, procedencia, derechos y hash de registro. Recibo Puck sin contenido ni referencias confidenciales; Mariane puede devolver la referencia pública. No ejecuta modelos, no contacta a editores, no añade fuentes ni comparte datos personales.

## Instalación
Ejecutar sudo bash apply.sh en Camelot cuando no haya jugadores activos. Comprueba hashes de las versiones activas, ejecuta 118 pruebas Python, 60 Node (57 históricas + 3 nuevas), compila y comprueba que el slot esté libre. Respeta las credenciales existentes; emite una nueva local vía systemd LoadCredential y verifica HTTP loopback y rechazo público. Conserva SQLite, VM, estado de partidas, configuración de rastreo y Nginx. Revierte archivos y servicios ante fallo. No modifica el gateway.
Validación local previa: 118 Python, 57 Node históricas con prueba de forja/consulta ampliada, 3 nuevas Node y build. Python ↔ TypeScript HTTP real con Atlas existente y observatorio sintético: ambos roles recuperaron referencias y petición anónima 401. Prueba sintética de 15.000 fichas: RAG 2,08 s. Producción pendiente de ejecutar y probar aventura desde Fox → Labyrinth.
