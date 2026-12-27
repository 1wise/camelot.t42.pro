# Camelot · Integración María / Studio
**Contrato de integración v3.0-rc · 2026-12-27**  
Base revisada: `1ca0c903e5b3d8dbcb397dc9235492dc239f39ec` de este repositorio.

## 0. Encargo para Studio (Ei)

Integrar este contrato en una **nueva revisión**, preservando la portada, la narrativa de la finca y el bosque encantado, los formatos portables JSON/HTML y la progresión de la partida. El repositorio Camelot es independiente de Labyrinth y Fox Guild. No reemplazar una instalación funcional ni modificar infraestructura, credenciales, cortafuegos o configuración de despliegue desde Studio. No incorporar datos privados o de jugadores reales. Los ejemplos y tests serán exclusivamente sintéticos.

La base ya mejora sustancialmente la distribución de modelos. Se pide consolidarla, no reconstruir la aplicación desde cero. Incluir en la entrega un resumen de archivos, pruebas ejecutadas y comprobaciones reales aún pendientes. No afirmar que está desplegada.

## 1. Contrato de personajes y motores

| Personaje | Motor local | Responsabilidad exclusiva |
|---|---|---|
| Puck | GPT-OSS 20B | Autor del mundo, relato, desafíos, diseño pedagógico y selección editorial de casos. |
| Mariane | Gemma 3 12B | Data mining, triaje, análisis y resolución del caso junto al jugador; consulta bajo demanda. |
| Miniyo.v2 | DeepSeek R1 7B | Control narrativo y cortafuegos del laberinto, reacción mimética, coherencia ambiental y poda sin alterar pruebas. |
| Ilustración | Motor de imagen local | Representar la escena; nunca mostrar una solución o una prueba no observada. |

- Puck utiliza su corpus editorial separado `rag/puck/cards.json` (36 fichas: 8 core y 7 por cada disciplina: datos, sistemas, monitorización, análisis de riesgos), el cuarteto Top144 y lore narrativo autorizado. Recuperación acotada y reproducible. Mantener tests del selector y comprobar que **la ruta HTTP real** usa el mismo corpus. No confundir la matriz de permisos/documentación con una prueba de llamadas efectivas.
- Mariane permanece **en espera**, no genera la entrada ni recibe el plan privado de Puck. Solo analiza pruebas realmente observadas/cotejadas y su procedencia, más guías analíticas apropiadas. La interfaz aquí no necesita esperar a Gemma.
- Miniyo puede generar variaciones ambientales después de que exista el mundo, nunca reescribir hechos o documentos probatorios. Si se calcula como parte preparatoria, no convertir su caída en un nuevo bloqueo.
- Las preferencias de modelo para conversaciones o voces no cambian por accidente el narrador. Si el proveedor alternativo ha sido seleccionado de forma explícita, identificarlo en UI y respetar su presupuesto; no usar servicios de pago ni enviar datos a terceros automáticamente. Por defecto se usa Puck local.
- La interfaz y `/api/health` deben informar **storyEngine: local_gpt_oss**, cardinalidad editorial observada y estado real del motor. Actualmente `server.ts` anuncia local_gemma en health aunque la configuración de roles indica GPT-OSS. Corregir también textos legados como «Tríada generando» y comentarios que atribuyen el relato a Gemma.

## 2. Una partida, un mundo, tres formas de acceso

### Flujo

```text
Entrada / acreditación del Tomo I
  -> sesión autorizada
  -> preparar hechos, cuarteto y guion Puck (una sola vez por jornada)
  -> validar y sellar expediente + manifiesto de /subroot
  -> aterrizar en /subroot
       |-- web: mismo expediente y estado
       |-- WebSocket SSH: abrir terminal del mismo expediente, usuario no administrador
       '-- SSH nativo: solo si existe implementación real y validada;
           mientras tanto, mostrarlo como pendiente, sin simular un acceso real
  -> conservar descubrimientos y cotejos por partida
  -> abandonar/reingresar: recuperar la jornada o avanzar únicamente según las reglas
```

La salida de /subroot es la primera prueba; **no se comienza en el directorio personal**. No confundir la terminal web ficticia con la PTY real. El componente de terminal debe obtener el acceso autorizado al manifiesto ya sellado y mostrar su identidad/revisión. La integración de la imagen invitada debe comenzar una sesión interactiva nueva en /subroot sin cambiar HOME, permisos, aislamiento ni autenticación. No escribir un comando del jugador simulando el resultado; verificar el primer `pwd` real antes de cualquier `cd`.

### Idempotencia y navegación

Puntos observados en la base: `src/App.tsx` → `handleStartLabyrinthTransition`, `onConnectSshToSubroot`, `onEnterNoviceWeb`, `handleNavSelect`; `src/components/IpxeBootView.tsx`; `src/components/CamelotWsTerminal.tsx`; `server.ts` → `POST /api/labyrinth-transition/forge`, `GET /api/world/state`, ruta de pase SSH; `src/server/unifiedWorldStore.ts` y materialización del manifiesto.

- Verificar pertenencia y jornada en el servidor antes de empezar trabajo. Para un mundo ya sellado, devolver/reutilizar el expediente autorizado sin llamar a ningún generador. En particular, entrar por SSH desde un mundo web **no** llama otra vez a forge. Cambiar de acceso no cambia edición, expediente, hash ni progreso.
- Si no hay mundo sellado, iniciar una sola forja autorizada; una consulta concurrente, clic repetido o reconexión se adjunta al mismo trabajo pendiente (identidad de mundo, jornada y autorización verificadas). No confiar solo en un contador/flag del navegador: la base crea un job nuevo por POST. El seguimiento del trabajo debe verificar pertenencia; no revelar resultados o tokens a otra sesión. Reintentar únicamente un intento fallido o cancelado confirmado, sin mutar un mundo aceptado.
- La acreditación y la obtención del pase deben preceder a la forja; evitar carreras durante la inicialización. Mantener autorización servidor-side y pase efímero, no persistir un bearer en localStorage, no recuperar credenciales solo con un identificador, no introducir contraseñas o excepciones de autorización para resolver la interfaz.
- Cuando la partida autoriza el siguiente avance real, crear una nueva jornada bajo las reglas y actualizar el manifiesto de manera consistente. Si hay terminal activa, no sobrescribir el mundo que está materializado. Conservar la limpieza de la instancia por partida y la comprobación de su recibo. La progresión de Taller y Gentoo no se da por implementada por mostrar un botón.

## 3. Hechos primero, narrativa después

El objetivo no es hacer mundos idénticos: cada jugador debe tener un expediente original. Sí es imprescindible que las pruebas sean resolubles y consistentes.

1. Selección determinista y versionada de hechos, relaciones, cuarteto y orden de observación. El cuarteto integra las cuatro disciplinas; Avatar aporta casos abstractos de conocimiento general con licencia y procedencia revisadas, no acusaciones reales. Mantener los 144 casos por colección (36 por disciplina) como entradas editorialmente aisladas; un catálogo ausente debe señalarse, no inventarse.
2. Puck narra a partir del plan. La base pide un JSON extenso y acepta el borrador si existe el drill; después usa directamente cuerpos de pruebas B17/R17/F31/A31/R31. **Ese control no basta.** Validar esquema completo, tamaños, campos y consistencia de los hechos, cronología, evidencias y originId. Las pruebas canónicas deben proceder del plan determinista; si se admite redacción del modelo, validar semántica contra ese plan y, ante duda, conservar el texto determinista. No aceptar como prueba un texto bonito que cambie el significado.
3. No extraer razonamiento interno como si fuera respuesta final. Rechazar resultado incompleto o inválido, aplicar respaldo local explícito con hechos idénticos y marcarlo honestamente. La escena no depende de que las tres voces respondan. Evitar consultas duplicadas, presupuestar el tiempo por etapa y comunicar estado real (no marcar «Listo» si solamente está en espera).
4. Sellar un manifiesto único. Web y terminal presentan exactamente los mismos archivos, identificadores y revisión. El cuarteto formativo puede ser un documento de consulta —no una prueba adicional— claramente separado. La vista pública no expone respuestas ocultas, el plan de Puck ni contenido de archivos no observados.
5. El análisis de Mariane contrasta fuentes: dos ecos de una misma procedencia no son dos pruebas. Miniyo no crea evidencia por mimetismo. Volver atrás es cotejar, no borrar un hecho observado. El tiempo/pausa de respuesta puede ayudar al propio jugador a reflexionar, pero no prueba engaño, culpa o diagnóstico. Conservar el cuaderno portable para reanudar; no transmitir el libro íntegro, fecha, alias, historial de latencia o datos de terceros al narrador cuando basta un resumen ficticio de escena.

## 4. Pruebas de aceptación que deben acompañar la entrega

Usar fixtures sintéticos y modelos simulados para demostrar propiedades; las comprobaciones reales se realizan separadamente y no se anuncian como realizadas hasta su readback.

| ID | Escenario | Resultado exigido |
|---|---|---|
| M01 | Generar una primera jornada con Puck | Una llamada al autor; 0 a Mariane en forja; selector editorial real, cuatro disciplinas. |
| M02 | Mariane solicitada después de cotejar | Una consulta analítica, sin plan privado, solución oculta ni evidencia aún no vista. |
| M03 | Puck devuelve JSON parcial, razonamiento sin final, timeout o hecho falso | Respaldo explícito, hechos y pruebas consistentes; no fingir salida del modelo. |
| M04 | Miniyo falla o cambia una afirmación probatoria | El mundo sigue disponible; el original no cambia. |
| W01 | Acreditar una partida nueva | Generación única; aterrizaje web en /subroot, expediente sellado. |
| W02 | Abrir terminal después de jugar en web | Cero llamadas nuevas a forge; mismo expediente, revisión y manifiesto. |
| W03 | Doble clic, dos solicitudes autorizadas concurrentes o reconexión durante primera forja | Un solo trabajo/modelo, seguimiento del mismo job. |
| W04 | Otro usuario/identidad no acreditada solicita estado, forja o terminal | Rechazo sin datos de la partida ni trabajo de modelo. |
| W05 | Nueva PTY real de la jornada | Primer pwd = /subroot, usuario sin privilegios, contenido visible coincide con web; no acceso a infraestructura ni a otra partida. |
| W06 | Cierre, limpieza y siguiente partida sintética | Instancia descartable limpia, credencial temporal retirada; no mezclar evidencia o progreso de partidas. |
| W07 | Reentrada o avance de jornada | Reentrada conserva edición/progreso; solo avance autorizado crea otra edición; no modificar una instancia activa. |
| W08 | Exportar e importar cuaderno | Reanudación consistente; distinguir cuaderno completo, recibo y entrada mínima de Puck. |
| U01 | Portada, libro, tablero y selección de acceso en escritorio/móvil | Sin pérdida de estilo y sin doble flujo de autoría; navegación y errores comprensibles. |
| R01 | Comprobación de salud y configuración | Autor GPT-OSS, RAG Puck real, estado de acceso real; sin divulgar secretos. |

Ejecutar instalación reproducible, `npm run lint`, `npm test` y `npm run build`; ampliar tests de aceptación existentes en vez de eliminarlos. Separar resultado de tests simulados de prueba real de terminal e inferencia. Si falta algún catálogo requerido, documentar el contrato de importación y no rellenarlo con ejemplos que aparenten alertas reales.

**Entrega solicitada:** revisión de código y tests en este repositorio, changelog breve, número de versión o identificador de build inequívoco y matriz anterior con PASS/FAIL/pendiente y motivo. Mantener intacto el despliegue previo hasta completar la validación privada. La publicación de una nueva revisión del código no constituye autorización para desplegarla.
