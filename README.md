# T42 · La cátedra del Laberinto

**LSDLaberinto · Escuela práctica de Linux, razonamiento, seguridad defensiva e inteligencia artificial**  
Edición María — v3.1.0-rc.1 · 1 de enero de 2027  
[Entrar en T42](https://t42.pro/) · [Comenzar con Fox](https://fox.t42.pro/) · [Laberinto](https://labyrinth.t42.pro/) · [Contacto](https://t42.pro/contacto/)

> Hay tiempo para una taza de té antes de decidir. El premio es el viaje, la aventura y lo que se aprende en ella.

## Novedades de la versión 3.1 · Mama Office, dos mesas

El despacho docente prepara el terreno; el jugador conserva la iniciativa. En Mama Office → Cátedra se pueden escoger los cinco presets (Libre, Potenciar cualidades, Trabajar capacidades, Contraste y Human driven), explorar el mapa cardinal de 48 ramas, sus 67 conexiones y las etiquetas activas de Mechanical Intelligence 1.6.0 (180 en total). La orientación es voluntaria, exportable como JSON mínimo y se consume en la próxima forja confirmada. Puck recibe objetivos pedagógicos, no las puntuaciones del jugador; las pruebas, las cuatro disciplinas y el desenlace permanecen bajo el contrato anterior.

La recreación abre un diálogo de espera que suspende la interacción de la partida. Una VM activa o una reserva en curso impiden la recreación protegida. La imagen se conserva entre pestañas de disciplina. No se inicia automáticamente una nueva sesión ni se impone un contador de tiempo a la tutoría.

**Estado de edición:** 3.1.0-rc.1. [Procedimiento de actualización en Camelot](Maria/out/2027-01-01-release-3.1/README.md). El protocolo del mundo/VM continúa siendo 3.0, por compatibilidad con las partidas existentes.

**Próxima edición:** tutoría opcional, observación en directo consentida y copiloto. Mariane propondrá al tutor una orientación basada en evidencias observadas y una pregunta que el humano podrá revisar, editar, complementar o descartar antes de compartir. No habrá solucionario obligatorio ni intervención automática. La reconstrucción selectiva real de ramas es otro incremento pendiente; la 3.1 selecciona focos formativos, no sustituye pruebas ya selladas.

## 1. Una aplicación cátedra

T42 es un entorno formativo modular de investigación, lectura, práctica de sistemas y contraste de evidencias. Utiliza una aventura literaria como hilo conductor para que el estudiante aprenda a formular hipótesis, leer documentación, orientarse por un sistema de archivos, comprobar registros y defender una interpretación razonada.

No es un concurso de comandos ni una máquina para obtener una respuesta correcta por repetición. Una partida puede tener desenlaces distintos, incluso quedar sin salida. Reconocer una hipótesis insuficientemente fundamentada, rectificar y explicar lo que todavía no se sabe forman parte del aprendizaje. La narración protege los descubrimientos, de modo que este documento no contiene solucionarios ni explica cómo superar pruebas concretas.

La cátedra admite aprendizaje individual y colaboración en equipos de hasta cuatro personas. Se propone para autoformación de administradores de sistemas, estudiantes de informática y humanidades, y talleres con acompañamiento docente. No requiere conocimientos previos de administración por parte de todos los participantes: el laboratorio simulado permite comenzar sin intervenir un sistema real.

### Cuatro disciplinas transversales

| Disciplina | Competencia que se trabaja | Evidencia formativa |
|---|---|---|
| Datos | Documentación, procedencia, integridad, cronología, interpretación de datos y fuentes | Dossier reproducible; distinción de hechos, inferencias y dudas |
| Sistemas | Linux, archivos, permisos, servicios, arranque, virtualización, mantenimiento y recuperación | Bitácora y comprobaciones en entorno controlado |
| Monitorización | Registros, supervisión, señales, continuidad de servicios y contraste de alertas | Línea de tiempo justificada y observaciones independientes |
| Análisis de riesgos | Priorización, impacto, incertidumbre y medidas defensivas reversibles | Informe argumentado y propuesta de mitigación proporcional |

El currículo dispone de un Atlas editorial de **144 piezas de mantenimiento Linux y 144 alertas críticas educativas**, organizado en **36 cohortes** y distribuido en las cuatro disciplinas. No equivale a un catálogo de incidentes reales: las alertas de fuentes externas pertenecen al observatorio documental, separado de las pruebas ficticias del juego.

### Método de la cátedra

1. **Leer y observar:** el estudiante parte de textos, escenas y registros, no de un solucionario.
2. **Operar:** practica comandos, navegación y contraste de archivos en una consola educativa.
3. **Contrastar:** distingue fuente, contexto, copia, evidencia observada y prueba independiente.
4. **Debatir:** Mariane ayuda a formular preguntas y a justificar lo que se puede concluir; no sustituye la decisión del estudiante.
5. **Documentar:** conserva sus lecturas, decisiones, dudas y rectificaciones en el cuaderno y expediente.
6. **Reproducir:** en la modalidad de administración real, despliega y verifica los servicios que sustentan la experiencia.

La orientación formativa (incluido el anecdótico y el triaje de competencias) se refiere a la tarea educativa, no al diagnóstico, la identidad o la aptitud laboral de una persona. Las pausas, la velocidad y las decisiones del juego no permiten atribuir culpa, rasgos psicológicos o capacidad profesional general. La revisión docente mantiene el criterio final.

## 2. Ecosistema de proyectos

El conjunto es deliberadamente modular. No es necesario instalar todos los componentes para jugar una partida simulada, y los tres motores del Laberinto no son equivalentes a un único chatbot generalista.

| Proyecto | Función dentro de la cátedra | Dependencia |
|---|---|---|
| [T42](https://t42.pro/) | Punto de entrada, presentación del conjunto y contacto institucional. | Acceso público; no es motor de inferencia. |
| [Fox · Tomo I](https://fox.t42.pro/) · [Git](https://github.com/1wise/fox.t42.pro) | Primera fase de lectura, caza y orientación. Introduce las cuatro disciplinas, el libro del jugador y el paso al Laberinto. | Necesario para el itinerario completo; el modo demo permite explorar el núcleo. |
| [LSDLaberinto](https://labyrinth.t42.pro/) · este repositorio | Núcleo narrativo y técnico: forja de mundos, consola, libros, pruebas, orientación, continuidad de expedientes y juego en equipo. | Núcleo obligatorio. |
| Camelot | Laboratorio de sistemas real. Ofrece VMs desechables controladas mediante una pasarela SSH sobre WebSocket, con autorización y limpieza acreditada. | Solo itinerario de laboratorio real. |
| [AlaWise](https://alawise.es/) | Biblioteca de filosofía, literatura y textos de referencia; selección documental y RAG por disciplina. Aporta analogías, perspectivas y contexto de lectura. | Enriquecimiento de los motores locales; no exige copiar toda la biblioteca al navegador ni entrenar de nuevo los modelos. |
| [FOX Ask-Jeeves · NOC](https://fox.ask-jeeves.pro/) | Observatorio documental de avisos, mantenimiento, sistemas, monitorización, riesgos, derechos y gobernanza digital. Indexación de fuentes, etiquetas, fichas, biblioteca y generación de paquetes RAG; adopta un motor por consulta. | Complemento documental, no autoridad sobre las pruebas del juego. |
| [FOX Malapinta · IT Breach Intelligence Guild](https://fox.malapinta.es/) · [Git](https://github.com/1wise/fox.malapinta.es) | Espacio de cooperación formativa, catálogo Top144, revisión editorial y conocimiento compartido. Consume las referencias documentales comunes sin duplicar innecesariamente su contenido. | Complemento de continuidad curricular y trabajo en equipo. |
| [Ask-Jeeves](https://ask-jeeves.pro/) | Herramientas de consulta monomodelo y adaptadores opcionales de proveedor; útiles para explorar un corpus o contrastar métodos. | Complemento; no desplaza la separación de funciones de T42. |
| [AUX · Netboot & Rescue](https://aux.1-s.es/) · [Git](https://github.com/1wise/aux.1-s.es) | Catálogo, arranque por red (iPXE), recuperación, instalaciones reproducibles y ejercicios de mantenimiento Linux. Extiende la cátedra a la infraestructura real. | Taller técnico ampliado; no es necesario levantar su espejo completo para una primera partida. |
| [PXE](https://pxe.1-s.es/) y [TEC](https://tec.1-s.es/) | Arranque y asistencia técnica/documentación, diferenciando recuperación, intervención y aprendizaje. | Complementos del itinerario AUX. |
| [1wise](https://1wise.es/) / OpenMinds | Marco de los proyectos independientes, colaboración y continuidad editorial. | Marco institucional; no es requisito técnico para ejecutar la aplicación. |

### Cómo se relacionan

```mermaid
flowchart TD
  T[T42 · entrada] --> F[Fox · orientación inicial]
  F --> L[LSDLaberinto · mundo y expediente]
  L --> S[Consola simulada]
  L --> V[Laboratorio real autorizado]
  A[AlaWise · biblioteca y RAG] --> L
  O[FOX Ask-Jeeves · observatorio y RAG] --> L
  O --> G[FOX Malapinta · Guild y catálogo]
  G --> F
  J[Ask-Jeeves · consulta monomodelo] --> O
  U[AUX / PXE / TEC · recuperación y despliegue] --> V
```

Diagrama de relaciones **funcionales**, no topología de red ni instrucciones de acceso. Los repositorios y servicios conservan identidades, versiones y permisos diferentes.

Los generadores de RAG producen referencias y fragmentos con procedencia, versión, licencia y huella. El observatorio y la biblioteca pueden alimentar instantáneas de Git para procesos editoriales posteriores. Las síntesis propuestas por modelos externos requieren cotejo humano y no se convierten automáticamente en nuevas pruebas del juego. El intercambio de instantáneas es una línea de integración; no implica que todos los productores estén ya publicando automáticamente.

## 3. Los tres motores y el papel de los RAG

| Motor | Modelo local de referencia | Papel |
|---|---|---|
| **Puck** | GPT-OSS 20B MXFP4 | Motor de historias y guía formador; compone un expediente ficticio y sus escenas a partir de un plan determinista, el Atlas y su corpus editorial. No garantiza que una partida tenga salida. |
| **Mariane** | Gemma 3 12B Instruct Q4_K_M | Orientación y cotejo bajo demanda. Cruza fuentes y anécdotas de AlaWise y FOX; propone perspectivas e interrogantes sin atribuir hechos nuevos al jugador ni revelar respuestas ocultas. |
| **Miniyo.v2** | DeepSeek-R1-Distill-Qwen-7B Q4_K_M | Variación ambiental del laberinto y narrativa de lectura; no recibe el solucionario de Puck ni modifica las pruebas canónicas. |
| Guion local | Sin modelo | Alternativa determinista, identificada como respaldo cuando corresponde. Permite practicar en equipos modestos o continuar si un modelo falla. |
| Ilustración local (opcional) | Motor de difusión compatible | Acompañamiento visual desacoplado. No aporta evidencia, no modifica el resultado de la partida y no es necesario para jugar. |

La revisión v3 separa los roles y los corpus. El RAG editorial de Puck no se entrega al jugador. El anecdotario de Mariane utiliza ambos corpus de manera acotada y no establece calificaciones o hechos probatorios. Los resultados de recuperación se contrastan con su referencia y huella; el mundo se sella en servidor, en vez de delegar su integridad en el texto libre de un LLM.

Cada respuesta narrativa se valida antes de integrarla. Una respuesta vacía, truncada o que copie instrucciones del formato puede utilizar un respaldo editorial identificado. El objetivo es ofrecer **lecturas sustanciales**, no llenar pantallas de etiquetas. La salida del modelo es texto formativo y no una autorización para ejecutar acciones en los servidores.

Los modelos locales son la referencia de esta edición. Los adaptadores a API externas son complementarios: se usarán de forma explícita, con credenciales propias, consentimiento, coste conocido y sin transmitir el historial privado o el solucionario. La ampliación general de proveedores para v3.1 es una línea de trabajo, no una funcionalidad universal garantizada en RC1.

## 4. Modalidades de ejecución y requisitos

Los números que siguen son un **presupuesto de dimensionamiento**, no mediciones garantizadas ni requisitos de fabricantes. CPU en hilos lógicos/vCPU, memoria en GiB y almacenamiento libre aproximado en GB/GiB según se indique. Se presupone Linux de 64 bits en la infraestructura, red estable y una cohorte pequeña. No se cuentan equipos ya existentes como compras obligatorias.

### A. Cátedra con terminal simulada

| Componente | Mínimo orientativo | Aconsejable |
|---|---:|---:|
| Puesto de estudiante con navegador moderno (cliente de una instalación remota) | 2 hilos, 4 GiB RAM, 1 GB libre | 4 hilos, 8 GiB RAM, SSD y pantalla cómoda para leer |
| Aplicación local: Node, compilación y servidor, guion sin modelos | 2 vCPU, 4 GiB RAM, 10 GB libres | 4 vCPU, 8 GiB RAM, 20–40 GB libres SSD |
| Servidor de aula pequeño, guion local | 4 vCPU, 8 GiB RAM, 40 GB libres | 8 vCPU, 16 GiB RAM, 80–120 GB libres SSD |
| Acceso a los motores alojados por el centro (opcional) | Sin GPU ni pesos de modelos en el cliente | Servidor dedicado a inferencia dimensionado en el apartado 5 |

En esta modalidad la terminal se comporta como entorno formativo simulado de archivos y comandos: **no es un shell del anfitrión**, no requiere KVM ni acceso SSH. La instalación del simulador no precisa cuentas de proveedores de IA ni suscripciones. Si se conectan motores remotos, su capacidad y autorizaciones se presupuestan por separado. La ejecución local del servidor de la cátedra no implica que el sitio desplegado sea completamente utilizable sin red en un navegador: las funciones dependientes del servidor requieren su propio backend.

### B. Cátedra completa con infraestructura y periféricos

Configuración de referencia: dos nodos Linux dedicados o equivalentes, separando el núcleo de conocimiento/inferencia del laboratorio real y de los servicios web. Los papeles se pueden reproducir en una sola máquina de formación suficientemente potente con aislamiento y límites de recursos; **no se recomienda mezclar un laboratorio de alumnos con servicios críticos de producción**.

| Componente | Mínimo para piloto acotado | Aconsejable para un aula / varias sesiones |
|---|---:|---:|
| Nodo de inferencia + biblioteca y RAG | 8–12 hilos; 48 GiB RAM (modelos con una sola ranura y carga controlada); 150 GB SSD libres | 16–24 hilos; 64–96 GiB RAM (96 si se requiere solapamiento sostenido de motores); 500 GB–1 TB SSD/NVMe |
| Nodo de aplicación + KVM + pasarela + observatorio/Guild | 8 hilos; 16 GiB RAM; 150–250 GB libres | 8–16 hilos; 32–64 GiB RAM; 500 GB–1 TB SSD/NVMe |
| Total de los dos nodos | 16–20 hilos; **64 GiB RAM**; 300–400 GB libres | 24–40 hilos; **96–160 GiB RAM**; 1–2 TB SSD/NVMe |
| Puesto de administración/docencia | 4 hilos, 8 GiB RAM | 8 hilos, 16 GiB RAM, SSD, acceso de gestión separado |
| Red | 100 Mbps estable; gestión y laboratorio segregados | Gigabit local; enlace exterior según descargas, alumnos y espejos; TLS, DNS y VPN de gestión cuando corresponda |

El total no incluye una GPU ni copias de seguridad externas ni el espejo íntegro de distribuciones AUX. La memoria mínima de 48 GiB del nodo de inferencia es un objetivo de piloto sujeto a comprobación; si el proceso usa más caché, solicita contextos grandes o activa ilustración en paralelo, se amplía la memoria antes de admitir más usuarios. El HDD puede servir para el piloto; un SSD mejora el tiempo de carga de modelos, las operaciones de disco de VMs y las restauraciones. El número de participantes web no equivale al número de sesiones SSH simultáneas: la infraestructura debe anunciar los slots realmente habilitados. Una partida de equipo puede compartir expediente sin multiplicar automáticamente el número de VMs.

#### Presupuesto por servicio y máquina virtual

Los siguientes valores son reservas orientativas **dentro de los nodos anteriores**; no se suman de nuevo al total de forma automática.

| Servicio o ejercicio | CPU | RAM de referencia | Reserva de disco |
|---|---:|---:|---:|
| Aplicación, proxy HTTPS y pasarela (servicios separados) | 2–4 vCPU | 2–4 GiB | 20–40 GB más registros |
| AlaWise, índices RAG y biblioteca | 2–4 vCPU | 2–4 GiB | 20–50 GB inicialmente; según corpus |
| FOX NOC, enriquecimiento y biblioteca compartida / Guild | 2–4 vCPU | 4–8 GiB | 50–150 GB inicialmente; crecimiento por histórico e índices |
| VM Alpine descartable (una sesión aislada) | 2 vCPU | 2 GiB (4 GiB con margen) | 20 GB lógicos, base/overlay y restauración aparte |
| VM Fedora de taller (cuando esté autorizada y disponible) | 2–4 vCPU | 4–8 GiB | 30–80 GB lógicos, según herramientas |
| Taller extendido AUX por preset con instalación real | 4 vCPU iniciales | 12 GiB | 120 GB de trabajo + 120 GB de respaldo por preset |
| Gestión, observabilidad y copias | 2–4 vCPU | 2–4 GiB | 20–50 GB de estado/logs más almacenamiento de backup externo |

Alpine y Fedora se dimensionan por slot activo real; multiplicar por el número de instancias simultáneas y reservar espacio para sus discos de base, restauración y copias. Los presets AUX son una reserva de taller extendido, no un requisito de LSDLaberinto. Si se reservan tres presets de 12 GiB y 240 GB, su suma es 36 GiB y 720 GB, antes de bases, ISOs y margen. Correrlos uno a uno reduce la RAM concurrente, pero no elimina el espacio de almacenamiento de los tres. El catálogo AUX íntegro se dimensiona con los bytes reales de sus imágenes seleccionadas, espejos y retención (no con el número de enlaces). Mantener margen de disco y probar recuperación antes de abrir la cátedra.

## 5. Presupuesto de los modelos locales

Archivos GGUF de referencia consultados el 30/12/2026. Son tamaños de los pesos cuantizados en **GB decimales**, no la memoria total del proceso ni una medición del hardware instalado. Las conversiones concretas pueden variar; fijar versiones y huellas en el inventario privado, respetando las condiciones de cada modelo.

| Motor y cuantización | Peso orientativo en disco | RAM para un proceso, contexto moderado y una ranura¹ | VRAM objetivo si se quiere acelerar² | CPU para uso aislado |
|---|---:|---:|---:|---:|
| Puck · GPT-OSS 20B MXFP4 | 12,1 GB | 16–20 GiB; aconsejable 24 GiB | 16 GiB como objetivo ajustado; 24 GiB aconsejable | 8–12 hilos |
| Mariane · Gemma 3 12B Instruct Q4_K_M (texto) | 7,30 GB | 10–12 GiB; aconsejable 16 GiB | 12 GiB; 16 GiB aconsejable | 6–8 hilos |
| Miniyo.v2 · DeepSeek-R1-Distill-Qwen-7B Q4_K_M | 4,68 GB | 7–8 GiB; aconsejable 12 GiB | 8 GiB; 12 GiB aconsejable | 4–8 hilos |
| **Tres pesos juntos** | **24,08 GB ≈ 22,4 GiB** | **33–40 GiB** de procesos orientativos, más SO/servicios/cachés | No caben necesariamente todos en una tarjeta de 24 GiB; repartir, descargar o aplicar offload controlado | Ajustar hilos y colas; no asignar todos a cada proceso |
| Ilustración (opcional) | Dependiente del modelo elegido | Reservar 8–16 GiB adicionales si usa CPU | 8–12 GiB orientativos para modelos pequeños; 16 GiB o más según resolución/modelo | No presupuestar latencia sin medir |

¹ Estimaciones de planificación para aproximadamente 8k–16k de contexto útil, con arquitectura y parámetros concretos a verificar. No son mínimos absolutos ni prometen tiempos de respuesta. Si un proceso no cabe, reservar más memoria o evitar concurrencia; no esconder los errores con swap ni recortar los textos de lectura a marcadores. OpenAI documenta la posibilidad de ejecutar gpt-oss-20b en equipos con 16 GB de memoria bajo condiciones compatibles; el presupuesto de una cátedra sigue siendo mayor.

² La aceleración GPU es **opcional**. La RAM del host sigue siendo necesaria para el sistema y las capas o buffers no descargados a GPU. Una carga docente con tres modelos residentes y generación concurrente se mide con su configuración real, incluyendo memoria de cada contexto, KV cache, buffers, ranuras y cachés; no se obtiene sumando solo los bytes de los pesos. Los presupuestos de CPU por modelo no son hilos simultáneos obligatorios: si se comparten recursos, limitar y medir la cola. No se requieren modelos de visión para las funciones textuales.

**Regla de cálculo:** memoria disponible ≥ pesos residentes + KV/cache de contextos + buffers del runtime + resto de procesos + margen. Mantener al menos un 20 % de margen tras medir el escenario representativo. El tamaño de `max_tokens` de salida no es el contexto: contar entrada, RAG, instrucciones, razonamiento y salida. Configurar una longitud que permita capítulos extensos y validar la prosa final; no aumentar ranuras sin probar el tiempo de respuesta.

En disco, reservar **50–80 GB solo para los tres pesos y una copia de actualización**, más runtime, índices, imágenes, registros y backups. Las reservas de la tabla B ya contemplan una instalación básica de pesos, no un espejo AUX completo. No exigir API de pago para la modalidad local; las llamadas a proveedores externos, si se eligen, tienen sus propias tarifas y límites y se contabilizan por tokens de entrada/salida.

Fuentes técnicas para las magnitudes de los archivos y el runtime:

- [GPT-OSS 20B GGUF, archivo MXFP4 (ggml-org)](https://huggingface.co/ggml-org/gpt-oss-20b-GGUF/tree/main) y [presentación de OpenAI](https://openai.com/index/introducing-gpt-oss/).
- [Gemma 3 12B Instruct GGUF Q4_K_M](https://huggingface.co/bartowski/google_gemma-3-12b-it-GGUF/blob/main/google_gemma-3-12b-it-Q4_K_M.gguf).
- [DeepSeek-R1-Distill-Qwen-7B GGUF Q4_K_M](https://huggingface.co/lmstudio-community/DeepSeek-R1-Distill-Qwen-7B-GGUF/blob/main/DeepSeek-R1-Distill-Qwen-7B-Q4_K_M.gguf).
- [llama.cpp · documentación del servidor, contexto y ranuras](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md).
- [libvirt · cadenas de imágenes de disco](https://libvirt.org/kbase/backing_chains.html).

## 6. Itinerario y tiempos docentes

La saga de referencia está diseñada alrededor de una **ronda de 42 horas**. No es una garantía de finalización ni una obligación de permanecer conectado 42 horas seguidas. Se puede distribuir en sesiones y utilizar las pausas para reflexión. La versión introductoria puede realizarse en un taller breve sin completar toda la saga.

| Actividad docente | Duración orientativa | Entregable |
|---|---:|---|
| Introducción a T42, lectura, conceptos de datos y consentimiento informado del ejercicio | 45–90 min | Cuaderno inicial y objetivos |
| Fox · primera fase y orientación | 1–3 h | Libro de entrada y razonamiento inicial |
| Exploración inicial del Laberinto (terminal simulada) | 2–4 h | Registros y decisiones de contraste |
| Continuidad de la aventura, lectura de capítulos y defensa del caso | Sesiones de 2–4 h; adaptable a la ronda de 42 h | Expediente, interpretaciones, dudas y revisiones |
| Taller Linux adicional / sistemas reales (cuando esté disponible) | 4–8 h por taller | Procedimiento reproducible y recuperación |
| Presentación, revisión y discusión en equipo | 1–2 h | Defensa argumentada y evaluación docente |

### Tiempo estimado del ejercicio de despliegue (administración de sistemas)

La instalación **también es un ejercicio de aprendizaje** y tiene un calendario distinto al del juego. Las siguientes cifras son estimaciones de trabajo activo y tiempo de calendario, para una persona con conocimientos básicos de Linux, DNS y Git; no se han medido como benchmark de rendimiento. Se supone disponibilidad de permisos, hosts Linux, imágenes verificadas y ancho de banda razonable. Con tutoría, el reparto de tareas puede reducir la espera.

| Alcance | Trabajo activo | Tiempo de calendario orientativo |
|---|---:|---:|
| A. Simulador local, código y guion local, sin IA | 30–60 min | 45–90 min |
| A+. Simulador con motores ya existentes | 1–2 h | 1–3 h |
| B1. Aplicación con un laboratorio VM piloto y motores ya preparados | 3–5 h | 4–8 h |
| B2. Cátedra completa con ambos nodos y periféricos básicos, desde sistemas Linux instalados | **10–19 h** | **2–3 jornadas** |
| B3. Desde bare metal vacío o para un estudiante que no conoce los servicios | 18–30 h | 3–5 jornadas, más revisión del tutor y dependencias externas |

Desglose de B2 (estimación de trabajo activo):

| Bloque | Horas | Comprobación |
|---|---:|---|
| 1. Inventario, permisos, instalación base y segregación de servicios | 1–2 | Versiones, capacidad disponible, acceso de recuperación |
| 2. Git, dependencias, build, servicio web, HTTPS y entorno simulado | 1–2 | Health y partida demo |
| 3. Modelos, runtime y validación de sus respuestas | 2–4 | Tres modelos identificados, presupuesto y respaldo honestos |
| 4. KVM/libvirt, imágenes base, pasarela autorizada, ciclo de vida y aislamiento | 2–3 | Entrada, salida y restauración acreditadas |
| 5. AlaWise, FOX, biblioteca, catálogos, datos y conectores RAG | 2–4 | Fuentes permitidas, recepción y procedencia verificadas |
| 6. AUX/PXE: catálogo inicial y prueba de arranque/recuperación seleccionada | 1–2 | Imagen y receta verificadas, sin espejo completo |
| 7. Integración, pruebas negativas, respaldo, dossier y traspaso | 1–2 | Prueba de extremo a extremo y procedimiento de reversión |
| **Total activo** | **10–19** | No sumar horas del juego |

Los tiempos de aprovisionamiento, validación de dominios/TLS, permisos de fuentes, descargas, compilaciones largas y publicación de contenido pueden ser asíncronos. Como ejemplo de capacidad: transferir 24,08 GB a 100 Mbit/s útiles tiene un límite teórico de unos 32 min; a 20 Mbit/s, unos 2 h 41 min. No confundir esa transferencia con la instalación, prueba y ajuste de los modelos. El espejo AUX entero, un histórico de alertas y el despliegue de todos los presets pueden añadir considerable tiempo y disco. Para un ejercicio docente, comenzar con las fuentes y una imagen seleccionadas, registrar los tiempos reales y ampliar después.

## 7. Ejecutar el modo simulado

La versión actual del repositorio de Camelot está en la raíz, sin depender de un subdirectorio `web/`. Entorno de referencia: Node.js 22.12+ (Vite 8 también admite 20.19+), npm y Git. Referencia: [Vite · requisitos de Node](https://vite.dev/guide/).

En una estación de pruebas, comprobar el nombre de la rama (versión María validada) y trabajar como usuario normal, no como root:

```bash
git clone --branch Maria-rc1-restaurada-2026-12-30 --single-branch \
  https://github.com/1wise/camelot.t42.pro.git t42-catedra
cd t42-catedra
npm ci
npm test
node --import tsx --test tests/fox-rag-client.test.ts \
  tests/mariane-anecdote.test.ts tests/academic-reading.test.ts \
  tests/narrative-display.test.ts
npm run build

# Prueba de aula local: sin API de pago ni pasarela SSH real.
HOST=127.0.0.1 PORT=3000 T42_PLATFORM_MODE=excalibur_web \
  DISABLE_GEMINI_API=1 CAMELOT_WS_SSH_ENABLED=0 \
  T42_PRIVATE_STATE_DIR="$(mktemp -d)" node --import tsx server.ts
```

Abrir `http://127.0.0.1:3000/`, elegir el modo demo o importar un libro de prueba y seleccionar **Guion local**. En una segunda terminal, `curl -fsS http://127.0.0.1:3000/api/health` confirma el estado del servidor (no demuestra que todos los modelos opcionales estén listos). El directorio temporal del ejemplo deja el estado de la práctica separado del proyecto; detener el proceso al acabar. Si se quiere conservar la partida, configurar un directorio de estado persistente, privado y respaldado.

Para pruebas de instalación en servidor, comenzar desde un árbol independiente y una revisión fija. No activar servicios de producción ni ejecutar scripts de repoblado sobre un repositorio o servidor en uso.

### Despliegue real: orden de trabajo, no instalador universal

1. Seleccionar las versiones de los proyectos y verificar sus archivos y dependencias.
2. Preparar la infraestructura Linux y la configuración de gestión segregada, TLS y DNS.
3. Compilar T42 y comprobar primero una partida con Guion local.
4. Preparar llama.cpp y los tres modelos; comprobar disponibilidad y respuesta final de cada rol, sin concederles autoridad de ejecución.
5. Instalar las VMs de formación y su autoridad de ciclo de vida; verificar la pasarela con credencial efímera, materialización del expediente y restauración de la instancia mediante los mecanismos autorizados.
6. Conectar los servicios de biblioteca y observatorio con permisos y corpus aprobados; verificar referencias, huellas y continuidad. No habilitar rastreo de un canal sin revisar su política y alcance.
7. Comprobar conexión Fox → Laberinto, documentación del Guild, una receta de AUX/PXE y los servicios que correspondan al alcance.
8. Realizar pruebas de usuario, recuperación y negativas; conservar evidencias, manifiesto y copia de seguridad. Publicar únicamente después de la revisión.

Los manuales son material de trabajo; **algunos scripts son históricos y no son instaladores actuales de un clic**. Antes de usar cualquier comando, revisar su versión y alcance. Los scripts de provisión general pueden ser inapropiados para un nodo existente.

- [Manual Excalibur](deploy/excalibur/EXCALIBUR.8.md): referencia para servicios de conocimiento e inferencia.
- [Manual Camelot](deploy/camelot/CAMELOT.8.md): referencia histórica y advertencias de despliegue.
- [Contrato de integración v3 RC](deploy/camelot/MARIA-INTEGRATION-v3.0-rc-DELIVERY.md): roles, pruebas de aceptación y separación de responsabilidades.
- [Pasarela WS/SSH](deploy/camelot/INTEGRATION-NOTES-WS-SSH.md): contrato técnico y requisitos del ciclo de vida.
- [Lenguaje formativo](deploy/camelot/TRAINING-LANGUAGE.md): alias multilingües y consola.

La configuración de producción (secretos, direcciones internas, certificados, rutas privadas, inventario de máquinas, identidades de servicio y credenciales de API) debe permanecer en el servidor administrado. No está incluida en este README ni debe copiarse a Studio, a un libro exportado o a un repositorio público. La futura fase Gentoo y la ampliación del taller y de múltiples instancias SSH se delimitan como evolución; no se presentan como prestaciones ya disponibles para todo jugador. La pasarela web actual utiliza SSH mediante WebSocket, **no anuncia SSH nativo directo**.

## 8. Estructura del repositorio

```text
/
├── README.md                  # Esta guía de cátedra
├── server.ts                  # Aplicación Express, contratos y forja
├── config.json                # Configuración de ejemplo no secreta
├── package.json / package-lock.json
├── src/                       # Interfaz React/Vite, consola, motor, tipos
│   ├── components/            # Lectura, orientación, pasarela, cuaderno
│   ├── engine/                # Simulación y artefactos portables
│   └── server/                # Autoridad, RAG, validación narrativa
├── rag/                       # Corpora y referencias según permisos
├── trees/                     # Árboles editoriales
├── assets/ · public/          # Recursos y materiales de la aplicación
├── tests/                     # Pruebas automatizadas
└── deploy/
    ├── camelot/                # Referencias de laboratorio KVM y pasarela
    ├── excalibur/              # Referencias de servicios de conocimiento
    └── ovh-baremetal/          # Kit histórico; no aplicar en producción
```

Las ramas Maria reproducen la entrega validada; las ramas Ei y Avatar corresponden a revisiones y contribuciones diferenciadas. Cualquier revisión de Studio debe empezar en un proyecto o rama independientes. No sincronizar sobre la rama de producción sin revisión de cambios. Usar commits fijados, hashes y regresiones para recuperar una versión verificable.

## 9. Evaluación, ética y derechos

El ejercicio se desarrolla en equipos propios, autorizados o simulados. No se dirige contra sistemas de terceros. Las máquinas de prácticas son aisladas, con permisos limitados, estado descartable y control de restauración; los modelos no administran las claves ni deciden qué pruebas se acreditan.

La evaluación se basa en calidad de la lectura, trazabilidad, coordinación, razonamiento crítico, medidas reversibles, documentación y capacidad de rectificar. Una resolución no se considera acreditada solo porque un modelo la haya afirmado. Para una cátedra con menores, usar casos ficticios, mínima recogida de datos, supervisión adecuada, recursos documentales revisados y prohibición de publicar expedientes personales o compartir claves.

Se respetan las licencias por obra, conjunto de datos, software y modelo. No se presupone que una fuente accesible o un informe institucional sea automáticamente de dominio público. Cuando el corpus editorial original se publica con CC BY 4.0, esa licencia no se extiende por defecto a contenido de terceros, pesos de modelos, traducciones o boletines cuyos titulares tengan condiciones distintas. Referenciar fuentes autorizadas y conservar atribución; si faltan derechos, limitar el material publicado y pedir autorización. El observatorio emplea solo canales acordes con las condiciones de acceso, no mecanismos de evasión de controles o límites.

## 10. Estado de la edición y contribuciones

La edición María RC1 recuperada el 30/12/2026 pasó **69 pruebas automatizadas y compilación**. El comando de inicio simulado de esta guía se comprobó con el frontend HTTP 200 y el modo sin pasarela real ni Gemini. La comprobación de salud pública en esa fecha confirmó el build de lectura limpia, los dos RAG configurados, el Atlas de 144 + 144 piezas y la pasarela WS habilitada. Estos resultados no constituyen una prueba universal de rendimiento, ni certificación profesional, ni demuestran que todos los periféricos estén activados en cada instalación. El administrador verifica el estado concreto de sus propios servicios antes de cada cohorte.

Se agradecen revisiones de código, correcciones documentales, nuevas fichas de fuentes con licencia verificada y propuestas de currículo. Presentar resultados de forma reproducible: origen, fecha, versión, licencia, método, límites, pruebas y condiciones de ejecución. Contacto institucional: [t42.pro/contacto](https://t42.pro/contacto/).

**T42 · OpenMinds — aprender a leer, contrastar, administrar y decidir.**


## 11. Mariane · orientación integrada y Erudito (2027-01-01)

La RC1 conserva el modo de dos mesas de Mama Office y añade el seguimiento de forja por hitos observados. Mariane incorpora en sus consultas normales una orientación de contraste, incertidumbre y refuerzo documental: AlaWise y FOX se consultan sólo por disciplina y propósito, sin otra inferencia de anecdotario. El jugador puede abrir fichas reales de FOX Malapinta con procedencia y ensayar una corrección en laboratorio. Cuatro puntos de Erudito de autoevaluación por ficha distinguen comprensión, contraste, propuesta de corrección y verificación. No otorgan gemas ni acreditan competencias.

Tras una recreación confirmada, el examen optativo entre jornadas ofrece cinco preguntas de fundamentos de la disciplina y contraste transversal, corregidas por clave determinista. Sin cronómetro ni sanción por omisión o error. El resultado local (0–5) orienta el repaso; los casos y las pruebas del juego permanecen independientes. El banco inicial no sustituye a una evaluación individual por dossier o a la revisión humana del tutor.

Activación en Camelot: [instrucciones de Mariane y Erudito](Maria/out/2027-01-01-mariane-erudito/README.md). Compatible con las dos bases 3.1 RC1 (con o sin seguimiento de forja), una vez terminadas las partidas y consultas. Comprobaciones: npm test (85 pruebas), TypeScript y Vite. Los ensayos con modelos simulados no acreditan el funcionamiento en vivo de Excalibur.


### Contacto institucional
En Descargas y Guía → Panel de Beta Test se abre el formulario central de [T42](https://t42.pro/contacto/) y el correo info@t42.pro. La exportación JSON de la partida es privada. [Parche frontend](Maria/out/2027-01-01-contacto/README.md), sin reiniciar servicios.


### Guardar y recuperar partidas
El menú principal y la entrada incluyen «Guardar / recuperar partida». Exporta una copia privada con estado local, Mesa activa y resultados Erudito asociados; recupera también informes Beta compatibles previa confirmación. Guía pedagógica antes de descargas técnicas. [Parche frontend](Maria/out/2027-01-01-partidas/README.md), sin reiniciar servicios.


### Entrada a FOX · Tomo I
El primer paso visible abre directamente el [libro de aventuras](https://fox.t42.pro/libro.html) o el [tablero](https://fox.t42.pro/caza.html) en otra pestaña. La recuperación sigue accesible; la Mesa Ei-go-1 es práctica opcional, no sustituye el recorrido de la saga. [Parche frontend](Maria/out/2027-01-01-entrada-fox/README.md), sin reiniciar servicios.
