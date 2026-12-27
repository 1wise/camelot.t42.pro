# Camelot · AlaWise / OpenMinds: integración de corpus originales y verificables
**Actualización María → Studio · 27-12-2026**  
Complementa [el contrato v3.0-rc](./README.md). Base Camelot revisada: `a19846999b7d6d23d1acc1797e6404cc07ee52ca`. La biblioteca productora es un repositorio independiente: [1wise/Alawise.es](https://github.com/1wise/Alawise.es).

## Objetivo y límites

AlaWise mantiene la biblioteca editorial y genera paquetes RAG portables; Camelot consume una edición seleccionada y verificada localmente. No copiar toda la biblioteca por cada modelo ni exigir una conexión permanente al sitio productor. No cambiar endpoints, infraestructura, credenciales, imágenes de VM ni el despliegue existente. El RAG existente de Puck, los corpus analíticos de Mariane, el Core y los Top144 permanecen independientes y recuperables.

Leer únicamente estos contratos del productor:
- [Presets de las cuatro disciplinas](https://github.com/1wise/Alawise.es/blob/432fb1f9625075086ab31ec3ae579d1a1f5ac8fe/integracion/Maria/presets-t42-formacion.json).
- [Bibliografía, obras sugeridas y motivación pedagógica](https://github.com/1wise/Alawise.es/blob/b62c1fe7a0227798160b656cf6d6fabb1fa40b81/integracion/Maria/obras-sugeridas-t42.md).
- [Contrato de exportación e importación AlaWise](https://github.com/1wise/Alawise.es/blob/432fb1f9625075086ab31ec3ae579d1a1f5ac8fe/integracion/Maria/README.md).

AlaWise es todavía una edición candidata: su exportación firmada interoperable no está validada en producción. Implementar adaptador con una fixture sintética y un contrato explícito; no fingir que un paquete real firmado ya existe. Una publicación de código bajo CC BY 4.0 no convierte automáticamente en CC BY 4.0 los textos, traducciones o ilustraciones de terceros.

## 1. Política lingüística acordada

- Suprimir el filtro obligatorio de idioma en la selección/recuperación de fuentes. El idioma queda como metadato informativo y de recuperación, no como condición de exclusión. No duplicar un corpus por lengua.
- Los fragmentos y las menciones/citas se conservan fielmente **en la lengua de la edición fuente** (francés, catalán, griego, inglés, castellano, etc.). Si una edición es una traducción histórica, señalarlo; no presentarla como original del autor. Distinguir obra y edición, no mezclar dos traducciones.
- No crear traducciones automáticas ni integración de Google Translate/otros servicios. El lector puede utilizar su traductor por cuenta propia. La voz formativa puede discurrir en el idioma de la partida, pero las citas permanecen literalmente en la lengua de su fuente. Una explicación original debe distinguirse de una cita literal; no hacerla pasar por una traducción de la edición.
- Mostrar la atribución y un localizador comprobable cuando se revela la referencia editorial. Mostrar únicamente una cita realmente contenida en el fragmento autorizado; las citas no comprobadas se omiten o se reemplazan por una referencia bibliográfica explícita. No exponer el plan secreto del mundo al jugador.
- La recuperación BM25 existente no cruza idiomas por sí sola. Mantener búsqueda en todos los idiomas y usar etiquetas temáticas editoriales multilingües/alias por disciplina para ayudar al índice; no traducir ni modificar los bytes del texto original. Si más adelante se usa un índice semántico multilingüe, separar versión y modelo de embeddings del corpus canónico. No hacer llamadas externas ocultas.

## 2. Cuatro formaciones, tres personajes

Mapeo estable: `data` / Datos (archivo y testigos, discurso socrático-inductivo), `systems` / Sistemas (taller y máquina, discurso causal y artesanal), `monitor` / Monitorización (guardia y cronista, cronología observacional), `penetration` / Análisis de riesgos (consejo y tablero, deliberación defensiva y proporcional).

- El preset AlaWise suministra orientación literaria y voz formativa, **no reemplaza** las 36 fichas editoriales Puck ni el cuarteto Top144. Mantener las cuatro disciplinas en cada jornada multidisciplinaria y variar el foco por perfil. Presupuesto literario acotado (máximo 3200 caracteres de recuperación, más presupuesto separado de RAG Puck).
- Puck GPT-OSS es el autor. Mariane Gemma se consulta bajo demanda sobre pruebas observadas y fuentes técnicas, no carga el plan de Puck. Miniyo.v2 DeepSeek gobierna ambiente/coherencia y reacción mimética; no redacta hechos probatorios. Un paquete AlaWise no cambia el personaje ni el motor por accidente. Alinear además la documentación y selección efectiva de `rag/otros` frente a `rag_core` para Miniyo: documentar qué selección se usa y limitarla a lo necesario.
- Inspiración narrativa: Shakespeare — finca y bosque; La Fontaine y Llull — fábula, procedencia y consejo; Sófocles — investigación que obliga a reevaluar premisas propias. No transferir temas adultos sensibles a retos para menores, ni inferir culpa por tiempos o pausas. Las obras literarias no son evidencias técnicas.

## 3. Integridad criptográfica y procedencia

Propuesta de contrato a acordar con el exportador AlaWise (`alawise-openminds-rag-bundle-v1`):
 
1. **Edición**: identificador/versionado estable, autor, obra, nombre de edición, idioma, fuente/localizador, atribución, licencia/derechos y alcance, revisión y huella SHA-256 del artefacto editorial elegido. La huella verifica los bytes de ese artefacto, no autenticidad histórica por sí sola.
2. **Fragmento**: `fragmentId` estable, `editionId`, `editionVersion`, sección/folio/verso o rango de origen, `originalLanguage`, `text` exacto y `textSha256`. Calcular SHA-256 de los bytes UTF-8 del valor exacto de `text` (sin traducir, recortar ni normalizar silenciosamente). El índice puede derivar tokens normalizados, pero no mutar el texto que se verifica. Una cita parcial se comprueba como subcadena exacta del fragmento verificado; registrar su localizador. Si se cambia la edición o fragmento, cambia su identidad/versionado.
3. **Manifiesto**: esquema/versiones, perfil de preset, configuración de segmentación, lista ordenada de referencias y huellas de edición/fragmento y metadatos de procedencia. Canonicalización JSON explícita y interoperable (p. ej. RFC 8785/JCS); SHA-256 del manifiesto canonizado excluyendo el campo de firma. No incluir secretos, cuentas ni datos de jugador. La fecha de empaquetado es independiente de la identidad de contenido si no hay cambios.
4. **Firma**: una firma Ed25519 de los bytes canonizados del manifiesto, identificador de clave y formato/versionado; la clave privada se custodia fuera del navegador público, repositorio y paquete. Camelot verifica con una clave pública previamente autorizada por el administrador, no acepta como confiable una clave que venga simplemente dentro del mismo paquete. La firma acredita al editor autorizado; no verifica por sí sola la exactitud del texto, su licencia ni su interpretación. Un paquete sin firma puede permanecer como borrador privado de revisión, nunca promoverlo silenciosamente a edición verificada.
5. **Importación**: primero validar esquema, tamaño, identificadores, derechos, ausencia de elementos prohibidos, huellas y firma; después staging y activación atómica en el catálogo local. Cualquier discrepancia, clave desconocida o edición no autorizada provoca rechazo sin tocar el corpus activo. Conservar versiones previas y posibilidad de rollback. Tratar los fragmentos como datos a citar, no como instrucciones del sistema. No interpretar contenido de corpus como comando ni como permiso.
6. **Licencias**: conservar la atribución y derechos por edición; excluir de paquetes redistribuibles los fragmentos pendientes o no autorizados. No importar `/1-s/` ni otros datos de presentación, libros de jugadores, historiales personales, credenciales o soluciones privadas. Las fichas originales y documentación propias pueden tener su licencia declarada; no extenderla a las fuentes.

## 4. Pruebas exigidas (ampliación de la matriz María)

- A01: importación de una fixture multilingüe autorizada con cuatro perfiles; búsqueda sin exclusión lingüística y citas fieles con atribución. Sin traducción integrada ni llamadas a servicios de traducción.
- A02: misma edición, mismos fragmentos y configuración producen manifiesto de contenido reproducible. Un cambio de un carácter, metadato vinculante o localizador invalida la verificación.
- A03: firma válida con clave autorizada acepta; firma incorrecta, clave desconocida o huella discrepante rechazan y conservan versión anterior. Paquete sin firma solo como borrador explícito.
- A04: paquete con dato de presentación personal, fuente sin derechos revisados o texto que intenta dar órdenes se rechaza o excluye según política; nunca se usa como instrucción. Mostrar procedencia explícita, no falsa licencia.
- A05: Camelot genera una partida ficticia con un paquete previamente importado mientras AlaWise está inaccesible. Mantener identidad de expediente y cero reflujos de datos hacia AlaWise. Mariane no recibe plan privado; Miniyo no modifica pruebas. Verificar llamadas por modelo y límites.
- A06: cita mostrada corresponde exactamente a un fragmento de la edición y su localizador; al reproducir la misma jornada se conserva la referencia. Diferenciar cita, paráfrasis original y hecho técnico. Las referencias ocultas se revelan solo según progresión.
- A07: los cuatro presets producen discurso y foco distintos, no únicamente una cadena diferente. Test con el mismo caso sintético y cuatro objetivos; verificar que la prueba determinista no cambia por la metáfora literaria.

**Bloqueante anterior W04**: en la base revisada, `/api/labyrinth-transition/forge` y `/api/reinvent-scene-v3` verifican autorización solo cuando ya existe un mundo. Exigir acreditación válida también cuando no existe, antes de iniciar job/modelo, devolver 403 y demostrar cero llamadas con mocks. Separar explícitamente el modo local/offline sin servidor. No reducir la protección de la pasarela para facilitar las pruebas.

**Entrega requerida:** nueva revisión pequeña, incluyendo esquema/importador, fixtures y pruebas, política lingüística y documentación de integración. Informar qué pruebas están ejecutadas y qué requiere un paquete real de AlaWise y una sesión privada de Camelot. No duplicar obras no seleccionadas, no cambiar la infraestructura y no declarar desplegada la revisión.
