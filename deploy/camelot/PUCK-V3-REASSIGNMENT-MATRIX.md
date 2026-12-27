# T42 v3 · Matriz de Reasignación de Motores, Permisos de Contexto y Presupuestos de Inferencia

Documento técnico vinculado a `Ei/in/ASIGNACION-PUCK-v3.md` y al paquete `T42 · Puck RAG 1.0.0` (`rag/puck/cards.json`, `rag/puck.manifest.json`, `tools/puck-rag.mjs`, `tests/puck-rag.test.mjs`).

---

## 1. Reparto Vinculante y Matriz de Permisos de Contexto

| Personaje | Modelo / Puerto | ID interno | Rol vinculante T42 v3 | Corpus y entradas permitidas | Contextos explícitamente prohibidos (HTTP `403` / aislamiento servidor) |
|---|---|---|---|---|---|
| **Puck** | GPT-OSS 20B (`:17005`) | `local_gpt_oss` | **Autor y guía formador** (`motorHistorias`). Forja trama, pasarela (B17/R17/P22/T-02), expedientes, pruebas F31/A31/R31, árbol de decisión, relatos y `visualPrompt`. | `puck` (`PUCK_RAG_DIR=rag/puck`, 36 fichas CC-BY-4.0, solo servidor), `qwen_historical_lore` (`rag/qwen/` conservado sin borrado), `top144_abstract` (cuarteto multidisciplinar de Avatar), `core` (canon AlaWise CC-BY-NC-SA-4.0), `world_plan_editorial` (privado servidor), `sanitized_visual_prompt`. | `player_intimate_data`, `other_games`, `response_pause_diagnostics`, `external_network`. |
| **Mariane** | Gemma 3 12B (`:17001`) | `local_gemma` | **Data mining, triaje, cotejo y resolución con el jugador**. Trabaja **bajo consulta** (`/api/world/mariane-consult`, `/api/phase2/mariane-step`); NO forja la pasarela al recrear mundos. | 3-RAG analítico aislado (`human_research`, `linux_foundation`, `core`) + `observed_world_facts` (solo descubrimientos y evidencias ya observados en la partida acreditada del solicitante). | `puck`, `qwen_historical_lore`, `world_plan_editorial` (solucionario), `hidden_facts`, `response_pause_diagnostics` (jamás deduce culpa/engaño por pausas), `player_intimate_data`, `other_games`, `original_proof_mutation`, `external_network`. |
| **Miniyo.v2** | DeepSeek R1 7B (`:17003`) | `local_deepseek` | **Control del laberinto `/subroot`**, cortafuegos narrativo, reacciones miméticas y coherencia de salas. | `otros` (`rag/otros`), `public_world_rules`, `mimetic_tasks`. | `puck`, `world_plan_editorial`, `hidden_facts`, `original_proof_mutation` (jamás muta F31/A31/R31 ni `visualPrompt`), `player_intimate_data`, `other_games`, `external_network`. |
| **SD Local** | `sd-server` (`:7860`) | `sd_local` | **Ilustración estética desacoplada** (no bloquea el inicio de partida). | `sanitized_visual_prompt` (exclusivamente emitido por Puck y saneado por `sanitizeVisualPromptForSd`). | `puck`, `world_plan_editorial`, `hidden_facts`, `player_intimate_data`, `other_games`, `original_proof_mutation`. |

### Separación de salidas de Puck (`worldPlan` vs `playerProjection`)
- **`worldPlan` (`PuckWorldPlan`)**: se calcula de forma determinista *antes* de narrar, valida el árbol con `validateAndNormalizeStoryTree`, fija relaciones `originId`, cuarteto Top144 y `editorialSolutionSummary`, y se persiste **exclusivamente en servidor** dentro de `UnifiedWorldStore`. Nunca se devuelve en `toPublicView()`, ni en `/api/reinvent-scene-v3`, ni se inyecta en Mariane o Miniyo.v2.
- **`playerProjection` (`PlayerWorldProjection`)**: proyección pública con hechos y rutas desbloqueadas únicamente.
- **`visualPrompt`**: prompt estético limpio saneado por `sanitizeVisualPromptForSd` (sin PII, sin marcas de solucionario ni pistas ocultas).

---

## 2. Matriz de Presupuestos de Inferencia, Latencia y Tokens

| Etapa | Motor | `max_tokens` (JSON) | Timeout por etapa (`stageBudgetMs`) | Manejo de razonamiento / truncado | Telemetría registrada |
|---|---|---|---|---|---|
| 1. Hechos deterministas + RAG Puck + Top144 | Servidor (local) | N/A | `< 100 ms` | Determinismo exacto por `(seed, factsVersion, revision, journey)`; SHA-256 verificado de `rag/puck/cards.json`. | Incluido en `telemetryMatrix.totalDurationMs`. |
| 2. Autoría editorial (Pasarela + Pruebas + `visualPrompt`) | Puck · GPT-OSS 20B (`:17005`) | `2048` | Configurable vía `CAMELOT_STAGE_TIMEOUT_MS` o `LOCAL_LLM_TIMEOUT_MS` (sin recorte artificial a `85s`). | `enableThinking: false` envía `chat_template_kwargs: { enable_thinking: false }` + `reasoning_format: 'none'` con reintento limpio si HTTP 400/422; detecta `reasoning_without_final_content` y `truncated_json` (`finish_reason === 'length'` / JSON sin cerrar) y cae a **Guion local** rotulado explícitamente como no generado por modelo. | `stageTimingsMs.puck`, `stageTokensPerSec.puck`, `memoryRssMb`. |
| 3. Variación ambiental del laberinto `/subroot` | Miniyo.v2 · DeepSeek R1 7B (`:17003`) | `1200` | Configurable vía `CAMELOT_STAGE_TIMEOUT_MS` o `LOCAL_LLM_TIMEOUT_MS` (sin recorte artificial a `85s`). | Misma política final-only + `forceDisableThinking` con fallback limpio; jamás sobrescribe F31/A31/R31 ni `visualPrompt`. | `stageTimingsMs.miniyo`, `stageTokensPerSec.miniyo`, `memoryRssMb`. |
| 4. Consulta analítica bajo demanda | Mariane · Gemma 3 12B (`:17001`) | `520` | `min(effectiveAppLlmTimeoutMs, 60_000)` | No se invoca al recrear el mundo (`marianeInvokedDuringForge: false`). Solo opera en `/api/world/mariane-consult` y `/api/phase2/mariane-step`. | `source`, `usedLocalFallback`, `fallbackReason`. |
| 5. Ilustración desacoplada | SD Local (`:7860`) / SVG local | N/A | Independiente (no bloquea apertura) | Recibe solo `visualPrompt` saneado; falla de forma segura a lámina SVG editorial. | `stageTimingsMs.image`. |

---

## 3. Migración No Destructiva de `rag/qwen/` e Independencia del RAG de Puck

1. **Sin borrado de archivos originales**: `rag/qwen/` permanece íntegro en disco. Su lectura se reetiqueta de forma compatible como `[LORE NARRATIVO HISTÓRICO · PUCK (rag/qwen migrado · ...)]` bajo el alcance exclusivo de Puck (`local_gpt_oss`).
2. **RAG de Puck independiente (`PUCK_RAG_DIR=rag/puck`)**:
   - Paquete oficial `1.0.0` verificado por SHA-256 (`a63c3682962ee44ef3942ddc38657eb0e17c4a64e9cb671301f9f65926c6637c`): 36 fichas (`8` invariantes + `7` por cada una de las 4 disciplinas), `corpus: "puck_editorial"`, `fictional: true`, licencia `CC-BY-4.0`.
   - Bloqueado con HTTP `403` en `/api/rag/query` y `/api/world/mariane-consult`.
   - `LocalRagStore.walkRagFiles` excluye `tests/`, `__tests__/`, `*.manifest.json`, `sources_manifest.json`, `*.test.*` y `*.spec.*` para evitar contaminación del índice.
3. **Licencias separadas**:
   - `rag/puck` (`CC-BY-4.0` original M&M),
   - insumos Top144 abstractos de Avatar (fichas abstractas sin atribuir fallos reales a proyectos ni personas),
   - Biblioteca AlaWise (`CC-BY-NC-SA-4.0`),
   - 3-RAG analítico de Mariane bajo filtro comercial/SPDX (`com_flt=1`).

---

## 4. Limpieza de VM y Recibo Persistido de Restauración

- `CamelotVmLifecycleAuthority.teardownAndRestoreSlot` emite un `VmCleanupReceipt` firmado con SHA-256 **únicamente** cuando tanto `revokeCredentialOnVm` como `restoreVmToCleanState` tienen éxito (`keyRevoked: true && vmRestoredClean: true`).
- `UnifiedWorldStore.loadExistingFromDisk()` **ya no limpia `vmRunning` tras un reinicio del servicio**.
- `UnifiedWorldStore.markVmStoppedAndPromotePending(...)` y `syncUnifiedWorldVmStoppedIfIdle(...)` exigen un `VmCleanupReceipt` verificado y coincidente con `(worldId, slotId, journeyRevision, manifestSha256)` antes de persistirlo en disco y promover `pendingManifest` a la siguiente jornada.
- Un slot ausente, en estado `restoring`, en cuarentena o tras un reinicio sin recibo persistido **nunca** avanza `journeyRevision`.
