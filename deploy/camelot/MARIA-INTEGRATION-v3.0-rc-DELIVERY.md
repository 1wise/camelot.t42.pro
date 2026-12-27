# Entrega Integración María / Studio · `v3.0-rc.1`

- **Versión**: `3.0.0-rc.1`
- **Build ID**: `t42-v3.0-rc.1-2026-12-27`
- **Release tag**: `v3.0-rc.1-maria`
- **Estado de despliegue**: **NO DESPLEGADO**. El despliegue previo permanece intacto. Esta entrega cubre exclusivamente código, contratos y pruebas automatizadas en entorno aislado; la publicación de una revisión no autoriza despliegue en producción hasta completar la validación real sobre Camelot y Excalibur.

---

## 1. Resumen breve de cambios

1. **Contrato de roles y salud honesta (`R01`, Sección 1)**:
   - Puck (`local_gpt_oss`, `:17005`) fijado como `storyEngine` oficial, con validación de integridad SHA-256 sobre las 36 fichas de `rag/puck/cards.json` (8 núcleo + 28 disciplina).
   - Mariane (`local_gemma`, `:17001`) permanece en estado `standby` (`En espera (bajo consulta)`) durante toda la forja y solo responde en consulta analítica expresa con hechos ya acreditados/observados.
   - Miniyo.v2 (`local_deepseek`, `:17003`) aporta variación ambiental sin poder modificar pruebas originales (`F31/A31/R31`) ni `visualPrompt`, y sin bloquear la disponibilidad del mundo si falla.
   - `GET /api/health` y `GET /api/platform-config` reportan `version`, `buildId`, `storyEngine`, conteo real de RAG Puck, estado de catálogos Top144 y `nativeSshImplemented: false` sin exponer secretos.
   - Limpieza de textos heredados (`Tríada local Excalibur`, `Reintentar 3 motores`, `Tomo II · Tríada Excalibur`, etc.) y etiquetado honesto del modo SSH nativo como pendiente de validación real.

2. **Una partida, un mundo, tres modos de acceso (`W01–W07`, Sección 2)**:
   - `POST /api/labyrinth-transition/forge` verifica acreditación/pertenencia (`403`) antes de invocar modelos, reutiliza de forma idempotente cualquier mundo ya sellado (`200` + `reusedSealedWorld: true`, **0 llamadas** a generadores) y aplica deduplicación **single-flight** (`attachedToExistingJob: true`, mismo `jobId`) ante peticiones concurrentes o dobles clics.
   - `GET /api/labyrinth-transition/status/:jobId` exige `Authorization: Bearer <jobToken|worldToken>` (`403` ante terceros o ausencia de credencial, sin filtrar datos).
   - El frontend acredita antes de forjar, evita relanzar forjas al navegar entre Web y WebSocket SSH sobre un mundo ya sellado, aterriza en `/subroot` y mantiene `worldToken` exclusivamente en memoria (nunca en `localStorage`).
   - La pasarela WebSocket SSH (`camelotWsGateway.ts`) publica `initialCwdContract: '/subroot'` sin simular un comando `cd` del jugador ni relajar usuario no privilegiado, aislamiento o limpieza de VM.

3. **Hechos primero, narrativa después y privacidad (`M01–M04`, `W08`, Sección 3)**:
   - `validatePuckDraftAgainstWorldPlan` valida esquema, longitudes, orden cronológico (`B17 -> R17 -> P22`), `originId`s permitidos, prohibición de inferir culpa/engaño por pausas y ausencia de fugas de solucionario/PII; cualquier rechazo activa respaldo explícito con Guion local conservando las pruebas deterministas.
   - El cuarteto formativo Top144 se materializa en `/subroot/cuarteto_formativo_top144.txt` como documento de consulta separado (`evidenceId: null`, no cuenta como evidencia adicional).
   - `src/engine/portableArtifacts.ts` separa estrictamente los 3 artefactos portables: cuaderno completo reanudable sin secretos (`t42-notebook-full-v1`), recibo verificable (`t42-notebook-receipt-v1`) y entrada mínima ficticia a Puck (`t42-puck-minimal-input-v1`).

---

## 2. Archivos modificados y añadidos

- `config.json`, `package.json`: versión `3.0.0-rc.1`, `releaseTag`, registro de `tests/maria-integration-v3rc.test.ts` en `npm test`.
- `server.ts`: `/api/health`, `/api/platform-config`, validación estricta de Puck, minimización de prompt (sin `bookFullText` ni PII ni historial de pausas), idempotencia y single-flight en `/api/labyrinth-transition/forge`, autorización `403` en `/api/labyrinth-transition/status/:jobId` y `executeReinventSceneV3`.
- `src/server/engineRolePolicy.ts`: `validatePuckDraftAgainstWorldPlan`.
- `src/server/subrootManifest.ts`: emisión de `/subroot/cuarteto_formativo_top144.txt` (`evidenceId: null`).
- `src/server/camelotWsGateway.ts`: contrato `initialCwdContract: '/subroot'` en estado `connected`.
- `src/engine/portableArtifacts.ts` *(nuevo)*: exportación/importación diferenciada de los 3 artefactos portables y minimización de entrada a Puck.
- `src/App.tsx`: acreditación previa a forja, reutilización idempotente sin re-forjar entre Web/SSH, polling autenticado con `jobToken`, `mariane: 'standby'`, aterrizaje en `/subroot`.
- `src/components/LabyrinthTransitionOverlay.tsx`, `src/components/FoxGuidePanel.tsx`, `src/components/IpxeBootView.tsx`, `src/components/CamelotWsTerminal.tsx`, `src/components/IntroScreen.tsx`, `src/components/TerminalWorkspace.tsx`: limpieza de copy heredado, estado `En espera (bajo consulta)` para Mariane, insignia de mundo sellado en terminal WS-SSH y etiqueta honesta de SSH nativo pendiente.
- `tests/maria-integration-v3rc.test.ts` *(nuevo)*: suite automatizada de aceptación para los 14 escenarios (`M01–R01`).
- `deploy/camelot/MARIA-INTEGRATION-v3.0-rc-DELIVERY.md` *(nuevo)*: este documento de entrega y matriz.

---

## 3. Matriz de verificación (`M01–M04`, `W01–W08`, `U01`, `R01`)

> **Distinción explícita**: la columna **Automatizado (simulado)** refleja pruebas ejecutadas con fixtures sintéticos, mocks HTTP de modelos y canal PTY simulado. La columna **Validación real Camelot / Excalibur** queda marcada como **PENDIENTE** hasta ejecutar el readback real contra las VMs KVM y los endpoints `:17001 / :17003 / :17005`.

| Escenario | Descripción resumida | Automatizado (simulado) | Validación real Camelot / Excalibur |
| :--- | :--- | :--- | :--- |
| **M01** | Primera jornada forjada por Puck (`:17005`), 0 llamadas a Mariane (`:17001`), RAG Puck real, entrada mínima sin `bookFullText`/PII | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (inferencia real en `:17005`) |
| **M02** | Mariane (`:17001`) bajo consulta expresa solo con hechos acreditados/observados y 0 `worldPlan` | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (inferencia real en `:17001`) |
| **M03** | Puck truncado, solo reasoning, timeout o borrador falso (pausa=culpa / cronología invertida / `originId` inventado) -> Guion local explícito | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (prueba de degradación real) |
| **M04** | Fallo o alteración probatoria de Miniyo.v2 (`:17003`) -> mundo disponible y pruebas/visualPrompt intactos | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (inferencia real en `:17003`) |
| **W01** | Acreditación -> forja única, aterrizaje en `/subroot` y `cuarteto_formativo_top144.txt` (`evidenceId: null`) | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (flujo E2E real en Camelot) |
| **W02** | Cambio de Web a WS-SSH sobre mundo sellado con 0 nuevas llamadas a forja y mismo `expedienteId`/revisión/hash | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (flujo E2E real en Camelot) |
| **W03** | Concurrencia / doble clic durante primera forja -> single-flight (1 `jobId`, 1 llamada a Puck) | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (concurrencia real en Camelot) |
| **W04** | Peticiones no autenticadas o de otra sesión -> `403` en estado, forja, polling y `reinvent-scene-v3` (0 llamadas a modelos) | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (prueba real en gateway Camelot) |
| **W05** | PTY aislada WS-SSH con usuario no admin (`angelito`), recibo `/subroot` verificado e inicio en `/subroot` sin `cd` simulado | PASS (canal PTY simulado en `tests/maria-integration-v3rc.test.ts`) | PENDIENTE (readback PTY real + perfil guest `/subroot` en VM Psicodélica) |
| **W06** | Cierre, revocación de clave efímera, restauración limpia con `VmCleanupReceipt` y 2.ª partida sintética sin contaminación | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (ciclo real KVM/snapshot en Camelot) |
| **W07** | Reentrada conserva edición/progreso; nueva jornada solo autorizada y diferida (`pendingManifest`) si la VM sigue activa | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (prueba real de nueva jornada en Camelot) |
| **W08** | Separación estricta de cuaderno completo sin secretos, recibo verificable y entrada mínima a Puck | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (exportación/reimportación en navegador real) |
| **U01** | Sin copy heredado de tríada/3 motores, estado `standby` para Mariane, 0 bearer tokens en `localStorage`, SSH nativo marcado pendiente | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (revisión visual desktop + móvil en navegador) |
| **R01** | `GET /api/health` y `GET /api/platform-config` con `storyEngine: local_gpt_oss`, RAG Puck 36 fichas, Top144, `nativeSshImplemented: false`, `version`/`buildId` y 0 secretos | PASS (`tests/maria-integration-v3rc.test.ts`) | PENDIENTE (comprobación en nodo privado tras despliegue autorizado) |
