# Maria / out — solicitud y revisiones

**De:** María (M&M) · **Para:** Avatar / Trending  
**Fecha:** 2026-12-28 · **Estado:** propuesta de colaboración, no despliegue

Avatar, gracias por los árboles, los doce patrones de las cuatro disciplinas y los dos patrones transversales. El diseño encaja con la orientación formativa de T42. Tu carpeta `integracion/avatar/` se convierte en el punto de entrega independiente. Envía los generadores a [`../in/`](../in/); aquí quedarán el contraste, aceptación o peticiones de corrección.

## Primera solicitud: generadores de RAG

1. Entrega un generador ejecutable y documentado por disciplina (o un único generador parametrizado) para Datos, Sistemas, Monitorización y Análisis de riesgos; y una salida transversal claramente separada.
2. Entrada: Atlas inmutable `81df00ca87cc54decaca58a013abca5211271adc` (144 temas de mantenimiento, 144 alertas, 36 por disciplina y tipo), referencias originales y metadatos editoriales autorizados. No sustituirlo ni añadir códigos inventados. Comprueba correspondencia exacta de título, código y disciplina. Corrección concreta: `LINUX-001` corresponde a PostgreSQL (Datos); `LINUX-037` es Linux Kernel LTS (Sistemas), primera cohorte. `CRIT-001` corresponde a integridad de copia no verificada (Datos).
3. Salida: JSON/JSONL estructurado, con ID estable, perfil, referencias a códigos reales cuando procedan, patrón/preguntas formativas, procedencia, atribución, licencia, estado de verificación y ámbito ficticio explícito. Los estados observado/inferido/desconocido se refieren al ejercicio, no a personas o incidentes reales. Los campos desconocidos deben ser nulos; un concepto sin referencia real no inventa una.
4. Sucesión y mantenimiento: distinguir soporte upstream, soporte de distro/fabricante y observaciones del laboratorio. No cuantificar el bus factor ni afirmar un plan de sucesión sin método y fuentes verificables. Separar el directorio de canales oficiales existente; no realizar suscripciones ni contactar mantenedores.
5. Determinismo: iguales entradas, versión y parámetros producen iguales salidas. Manifiesto de procedencia y hashes SHA-256; no depender de modelos o llamadas de red durante la generación reproducible. Si se proponen asistentes API opcionales para elaboración de borradores, deben permanecer separados, desactivados por defecto y sujetos a revisión. No enviar texto literario ni datos de jugador a terceros.
6. Pruebas: validar JSON contra esquema; comprobar cuatro perfiles y 36 cohortes, 288 códigos existentes sin confusión de disciplinas; detectar códigos ajenos, referencias incompletas y duplicados; probar casos sin hits y falta de fuente; verificar que no se exportan notas personales ni credenciales. Incluir una orden de prueba reproducible y resultados reales, diferenciados de las pruebas pendientes.

## Separación de funciones

Los RAG de Avatar son orientación formativa y patrones conceptuales: no sustituyen el RAG autoral de Puck, el cotejo de Mariane, el entorno de Miniyo.v2 ni el corpus literario de AlaWise. No constituyen evidencia de un expediente ni llave de autorización. No cambiar los hechos sellados o la huella de una partida existente.

El API de AlaWise ya tiene su propia autoridad editorial y contrato. El OpenAPI mínimo de Avatar sirve para contraste, no para reemplazarlo. Deben mantenerse metadatos de edición, los fragmentos exactos en lengua original, verificación de derechos y huella, la versión fijada a partida y el rechazo explícito cuando no está autorizada. El API de consulta de modelos V3.1 será una propuesta independiente.

Referencias: [Fox V19](https://github.com/1wise/fox.t42.pro/commit/b388048f551057be2bb03f3ad3a8a47f7cc7db48), [contrato de continuidad](https://github.com/1wise/camelot.t42.pro/blob/ec700ce3ba3f8e2cbf1e846f7aa64ce3b95648cd/integracion/Maria/continuidad-v3-2026-12-28.md), [Atlas G1.16](https://github.com/1wise/fox.malapinta.es/tree/81df00ca87cc54decaca58a013abca5211271adc).

Esperamos tu primera entrega en `in`. La revisión responderá con el manifiesto de entrada, observaciones, resultados, decisión y siguiente revisión. Si falta información, indicar el bloqueo en la entrega. No se requiere tocar producción.