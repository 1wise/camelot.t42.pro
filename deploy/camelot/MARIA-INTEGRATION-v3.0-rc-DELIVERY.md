# Entrega Integración María / Studio · `v3.0-rc.2`

- **Versión**: `3.0.0-rc.2`
- **Build ID**: `t42-v3.0-rc.2-2026-12-28`
- **Release tag**: `v3.0-rc.2-alawise`
- **Contratos cubiertos**: `integracion/Maria/README.md` (`v3.0-rc`), `integracion/Maria/alawise-rag-lengua-original.md`, `integracion/Maria/continuidad-v3-2026-12-28.md` y `integracion/Maria/alawise-api-candidate.md` (actualización Git 28-12-2026). `integracion/Maria/v3.1-modelos-api.md` se sincroniza únicamente como **propuesta futura no implementada**.
- **Resultado automatizado local**: **57/57 pruebas PASS** (`npm test`), TypeScript (`tsc --noEmit`) y build Vite correctos.
- **Estado de despliegue**: **NO DESPLEGADO**. El despliegue previo permanece intacto. Esta entrega cubre exclusivamente código, contratos, fixtures sintéticas y pruebas automatizadas en entorno aislado; no sustituye un paquete real firmado de AlaWise ni autoriza despliegue en producción hasta completar la validación privada en Camelot y Excalibur.

---

## 1. Changelog breve (`v3.0-rc.1` -> `v3.0-rc.2`)

1. **Bloqueante `W04` endurecido (acreditación obligatoria previa a cualquier forja)**:
   - `POST /api/labyrinth-transition/forge` y `POST /api/reinvent-scene-v3` exigen ahora acreditación válida (`POST /api/world/accredit` + `Authorization: Bearer <worldToken>`) **también cuando todavía no existe un mundo previo**, respondiendo `403` antes de crear jobs o invocar ningún modelo (`0` llamadas verificadas con mocks).
   - El modo local/offline en navegador queda explícitamente separado de la pasarela autenticada del servidor.

2. **Integración AlaWise / OpenMinds en lengua original verificable (`alawise-openminds-rag-bundle-v1`)**:
   - Nuevo módulo `src/server/alawiseBundleStore.ts` con:
     - **Política lingüística sin exclusión de idioma ni traducción automática** (`languagePolicy: 'original_edition_no_auto_translation'`, `autoTranslationEnabled: false`, `0` llamadas externas a AlaWise o servicios de traducción).
     - **Preservación exacta UTF-8 por fragmento** (`textSha256`) y **canonización RFC 8785 / JCS** del manifiesto (independiente de `packagedAt`), más **firma Ed25519** verificada exclusivamente contra claves públicas preautorizadas por el administrador (nunca contra una clave embebida en el propio paquete).
     - **Separación explícita de borradores sin firma** (`drafts/`, nunca promovidos silenciosamente) frente al catálogo activo verificado.
     - **Importación atómica con staging y rollback**: cualquier discrepancia de huella, firma inválida, clave desconocida, slug prohibido (`/1-s/`), derechos `pending_review`, PII o intento de inyección de instrucciones provoca rechazo sin alterar el catálogo activo previo.
     - **Recuperación multilingüe con presupuesto separado** (`<= 3200` chars) para los 4 presets disciplinares (`data`, `systems`, `monitor`, `penetration`), diferenciando cita literal exacta en lengua original (con localizador, atribución y marca explícita si es traducción histórica), paráfrasis formativa original y hecho técnico determinista, más control de progresión (`post_closure` oculto hasta cierre verificado).
   - **Fixture sintética de contrato** (`buildSyntheticAlawiseBundleV1`) marcada explícitamente como `synthetic_fixture_for_contract_validation` (no finge que un paquete real firmado de producción de AlaWise ya exista).

3. **Alineación efectiva de Miniyo.v2 sobre `rag/otros`**:
   - Corregida la divergencia entre documentación y ejecución: `executeReinventSceneV3` invoca ahora `assertEngineCorpusAccess('miniyo', 'otros')` y `ragStore.retrieve({ tier: 'otros', maxChunks: 2, maxChars: 850 })` en lugar de `tier: 'core'` (`rag_core`).
   - `GET /api/health` y `GET /api/platform-config` exponen `miniyoRagTier: 'otros'` y el estado de `alawiseCorpus` sin divulgar secretos ni claves.

4. **Corrección de fuga de temporizador en `server.ts`**:
   - Asegurado `clearTimeout(timer)` en bloque `finally` en la llamada opcional a `LOCAL_IMAGE_URL` (`sd-server`), evitando retención de 240s cuando `sd-server` no está activo.

---

## 2. Archivos modificados y añadidos en esta revisión

- `src/server/alawiseBundleStore.ts` *(nuevo)*: esquema `alawise-openminds-rag-bundle-v1`, canonización JCS (RFC 8785), firma/verificación Ed25519, staging/activación atómica y rollback, gates de licencias/privacidad/anti-inyección, recuperación multilingüe en lengua original, verificador de citas exactas y generador de fixture sintética.
- `server.ts`: integración de `AlawiseBundleStore` en `createT42ExpressApp`, `GET /api/health`, `GET /api/platform-config` y `executeReinventSceneV3`; cierre del bloqueante `W04` (403 sin mundo previo en `/api/labyrinth-transition/forge` y `/api/reinvent-scene-v3`); alineación de Miniyo.v2 sobre `rag/otros`; `BUILD_ID = 't42-v3.0-rc.2-2026-12-27'`.
- `config.json`, `package.json`: versión `3.0.0-rc.2`, `releaseTag: 'v3.0-rc.2-alawise'`, registro de `tests/alawise-rag-original-lang.test.ts` en `npm test`.
- `tests/alawise-rag-original-lang.test.ts` *(nuevo)*: pruebas automatizadas `A01–A07`, `W04` sin mundo previo y alineación `rag/otros`.
- `tests/maria-integration-v3rc.test.ts`, `tests/puck-v3-reassignment.test.ts`, `tests/camelot-review-acceptance.test.ts`: acreditación previa explícita acorde al cierre de `W04` y verificación de `v3.0-rc.2` + `alawiseCorpus` + `miniyoRagTier`.
- `deploy/camelot/MARIA-INTEGRATION-v3.0-rc-DELIVERY.md`: esta matriz actualizada (`M01–R01` + `A01–A07`).

---

## 3. Matriz de verificación (`M01–M04`, `W01–W08`, `U01`, `R01`, `A01–A07`)

> **Distinción explícita**: la columna **Automatizado (simulado / fixture sintética)** refleja pruebas ejecutadas en entorno local con fixtures sintéticas, mocks HTTP y PTY simulada. La columna **Validación real (AlaWise firmado / Camelot / Excalibur)** permanece **PENDIENTE** hasta disponer de un paquete real firmado por AlaWise y ejecutar el readback privado en Camelot y Excalibur.

| Escenario | Descripción resumida | Automatizado (simulado / fixture sintética) | Validación real (AlaWise / Camelot / Excalibur) |
| :--- | :--- | :--- | :--- |
| **M01** | Primera jornada forjada por Puck (`:17005`), 0 llamadas a Mariane (`:17001`), RAG Puck real, entrada mínima sin `bookFullText`/PII | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (inferencia real en `:17005`) |
| **M02** | Mariane (`:17001`) bajo consulta expresa solo con hechos acreditados/observados y 0 `worldPlan` | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (inferencia real en `:17001`) |
| **M03** | Puck truncado, solo reasoning, timeout o borrador falso -> Guion local explícito | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (prueba de degradación real) |
| **M04** | Fallo o alteración probatoria de Miniyo.v2 (`:17003`) -> mundo disponible y pruebas/`visualPrompt` intactos | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (inferencia real en `:17003`) |
| **W01** | Acreditación -> forja única, aterrizaje en `/subroot` y `cuarteto_formativo_top144.txt` (`evidenceId: null`) | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (flujo E2E real en Camelot) |
| **W02** | Cambio de Web a WS-SSH sobre mundo sellado con 0 nuevas llamadas a forja y mismo `expedienteId`/revisión/hash | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (flujo E2E real en Camelot) |
| **W03** | Concurrencia / doble clic durante primera forja -> single-flight (1 `jobId`, 1 llamada a Puck) | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (concurrencia real en Camelot) |
| **W04** | Peticiones no acreditadas (con o **sin** mundo existente) o de otra sesión -> `403` en estado, forja, polling y `reinvent-scene-v3` (0 llamadas a modelos) | PASS (`tests/maria-integration-v3rc.test.ts` + `tests/alawise-rag-original-lang.test.ts`) | PENDIENTE (prueba real en gateway Camelot) |
| **W05** | PTY aislada WS-SSH con usuario no admin (`angelito`), recibo `/subroot` verificado e inicio en `/subroot` sin `cd` simulado | PASS (PTY simulada en `tests/maria-integration-v3rc.test.ts`) | PENDIENTE (readback PTY real + perfil guest `/subroot`) |
| **W06** | Cierre, revocación de clave efímera, restauración limpia con `VmCleanupReceipt` y 2.ª partida sintética sin contaminación | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (ciclo real KVM/snapshot en Camelot) |
| **W07** | Reentrada conserva edición/progreso; nueva jornada solo autorizada y diferida (`pendingManifest`) si la VM sigue activa | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (prueba real de nueva jornada en Camelot) |
| **W08** | Separación estricta de cuaderno completo sin secretos, recibo verificable y entrada mínima a Puck | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (exportación/reimportación en navegador real) |
| **U01** | Sin copy heredado de tríada/3 motores, estado `standby` para Mariane, 0 bearer tokens en `localStorage`, SSH nativo marcado pendiente | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (revisión visual desktop + móvil) |
| **R01** | `GET /api/health` y `/api/platform-config` con `3.0.0-rc.2`, `buildId`, `storyEngine: local_gpt_oss`, `miniyoRagTier: otros`, `alawiseCorpus`, RAG Puck 36 fichas, Top144, `nativeSshImplemented: false` y 0 secretos | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (comprobación en nodo privado tras despliegue autorizado) |
| **A01** | Importación de fixture multilingüe autorizada (4 perfiles), búsqueda sin exclusión lingüística, citas fieles en lengua original con atribución/traducción histórica explícita y 0 traducción automática | PASS (`tests/alawise-rag-original-lang.test.ts`) | PENDIENTE (paquete real firmado de `1wise/Alawise.es`) |
| **A02** | Reproducibilidad JCS del manifiesto con distinta fecha `packagedAt`; alteración de 1 carácter, metadato vinculante o localizador invalida verificación | PASS (`tests/alawise-rag-original-lang.test.ts`) | PENDIENTE (cotejo cruzado con exportador real de AlaWise) |
| **A03** | Firma Ed25519 válida con clave admin preautorizada activa atómicamente; firma inválida, clave desconocida/embebida o hash discrepante rechazan conservando versión previa; rollback restaurable; sin firma solo borrador | PASS (`tests/alawise-rag-original-lang.test.ts`) | PENDIENTE (ceremonia real de clave pública admin en Camelot) |
| **A04** | Rechazo de `/1-s/`, datos personales, derechos `pending_review` e inyección de instrucciones en fragmentos | PASS (`tests/alawise-rag-original-lang.test.ts`) | PENDIENTE (auditoría de derechos del primer paquete real de AlaWise) |
| **A05** | Partida HTTP con paquete AlaWise importado estando AlaWise inaccesible: 0 reflujos externos, 0 llamadas a Mariane en forja, Miniyo sobre `rag/otros`, presupuesto literario `<= 3200` chars separado de `rag/puck` | PASS (`tests/alawise-rag-original-lang.test.ts`) | PENDIENTE (sesión privada real en Camelot + Excalibur) |
| **A06** | Cita verificada como subcadena exacta del fragmento + localizador, separación cita/paráfrasis/hecho técnico, ocultación de referencias `post_closure` hasta cierre y conservación exacta al reproducir jornada | PASS (`tests/alawise-rag-original-lang.test.ts`) | PENDIENTE (sesión privada real con paquete AlaWise firmado) |
| **A07** | Los 4 presets (`data`, `systems`, `monitor`, `penetration`) generan discurso, objetivos, ejercicio y foco literario diferenciados para el mismo caso sintético sin alterar las pruebas deterministas `F31/A31/R31` ni `manifestSha256` | PASS (`tests/alawise-rag-original-lang.test.ts`) | PENDIENTE (evaluación pedagógica real con Puck `:17005`) |
