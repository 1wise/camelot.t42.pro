# Camelot: AlaWise API privada — candidata 2026-12-28

Aplica sobre Studio v3.0.0-rc.1; no es un despliegue ni una autorización de acceso público. Sustituye la parte de intercambio por paquetes del contrato alawise-rag-lengua-original.md: para esta biblioteca, la exportabilidad no es requisito. Las tres formas de acceso al juego siguen compartiendo expediente.

## Servicio real en Excalibur
- Sistema permanente: API de recuperación 127.0.0.1:8787, editor privado 127.0.0.1:8788. Socket restringido a 10.42.6.1:8787 en wg-cam-exc, permitido solo desde 10.42.6.2. Sin rutas editoriales ni públicas.
- Indexado `alawise-beta3-v1` (BM25 Unicode). La prueba real desde Camelot devolvió 200 para cada disciplina y 401 sin token, 403 para finalidad editorial. Lectura autorizada: 4 ediciones por perfil, 422/264/779/392 fragmentos según perfil. Las 32 ediciones editadas del índice privado no equivalen a las ediciones autorizadas para juego.
- Token separado del editor, alcance rag:read, perfiles data/systems/monitor/penetration, finalidades puck_narrative/mariane_analysis. NO conceder rag:context hasta validar su tratamiento seguro y derechos. La biblioteca no recibe datos de jugador, nombres, notas, expedientes, preguntas o latencias.

## Candidata
- Configuración exclusivamente backend: `ALAWISE_RAG_TOKEN_FILE` (archivo privado legible por el usuario del servicio), `ALAWISE_RAG_CORPUS_VERSION=alawise-beta3-v1`. La URL de WireGuard está fija en el cliente para impedir redirección de credenciales a proveedores externos. No copiar la clave a Git ni a Vite. Ausencia de configuración = disabled; errores/versiones revocadas = unavailable; sin hits = empty; sin cambio silencioso a latest.
- Puck consulta solamente al forjar con su motor local y pertenencia acreditada; Mariane lo hace bajo consulta autenticada. Selecciones estáticas por disciplina y finalidad, sin filtro de idioma. Miniyo.v2, los proveedores externos, la UI y las VM no reciben estos fragmentos ni la clave.
- Solo edición AlaWise, contextOnly=false, hash SHA256 exacto de texto UTF-8 comprobado. El registro del servidor identifica cada resultado con corpusVersion, profile, profileVersion, editionId, sourceId, chunkId, locator, textSha256. No confundir hash de edición de origen con hash exacto del fragmento ni IDs homónimos entre perfiles. No registra la pregunta, el texto, el token ni la identidad del jugador.
- Los fragmentos son contexto formativo, no autoridad sobre hechos, solución ni credenciales; se entregan al modelo local como datos delimitados. Recibo HTTP solo estado, cuenta y versiones, nunca cuerpo de los fragmentos. El estado retrieved no garantiza aceptación de la narrativa por el validador.
- Para Camelot baremetal (o si se configura la biblioteca), la forja y reinvención de sesiones sin acreditación deben devolver 403 antes de invocar un motor o biblioteca; asimismo se verifica pertenencia antes de sincronizar una VM. No hace pública la aplicación ni certifica todas las rutas SSH existentes.

## Validación
Pruebas automatizadas con material ficticio: no enviar consultas del jugador, recepción de fragmento en Puck y Mariane (no Miniyo), rechazo previo a modelos y RAG para nueva sesión no acreditada, 401/409/timeout/malformado, rechazo de textos no editados, context-only y hash incorrecto, ausencia de fragmento crudo en las respuestas. La ruta existente de forja asíncrona se prueba sin solicitar una imagen real.

Pendiente en Camelot: arranque de la candidata en puerto loopback nuevo y estado aparte, un expediente ficticio con Puck GPT-OSS real; Mariane solo bajo consulta; comprobar registros de recepción y separarlos de la validación semántica de citas, probar PTY real y primer pwd=/subroot. El piloto anterior y Nginx se conservan hasta pasar esas comprobaciones. La acreditación del juego no sustituye control de acceso al servicio público; revisar concesión/liberación SSH y progresión antes de abrir Internet.

Resultado local del 2026-12-28: 53/53 pruebas, TypeScript y Vite correctos. La prueba de helper debe ejecutarse desde un checkout fuera de /tmp: el driver rechaza deliberadamente binarios situados allí. No se cambió esa barrera.
