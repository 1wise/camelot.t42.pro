import { isStandaloneNarrativeMarker } from '../engine/narrativeMarkers.ts';

/** Private-format instruction echoes must never become public prose. */
export function isNarrativeTemplate(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const text = value.normalize('NFKC').trim();
  return (
    text.split(/\r?\n/u).some(isStandaloneNarrativeMarker) ||
    /(?:<=|≤|>=|≥)\s*\d+|\b\d+\s*(?:chars?|caracteres|tokens?)\s*(?:máx(?:imo)?|max(?:imum)?)?$/iu.test(text) ||
    /^(?:nota narrativa de sala|english aesthetic illustration prompt|aviso[123]|texto de ejemplo|rellenar aquí|placeholder|rootParagraph[12]|extraFileContent)[\s.]*$/iu.test(
      text,
    ) ||
    /^\d+\s+frases?$/iu.test(text)
  );
}

const readings = {
  rootParagraph1:
    'La primera galería parece una biblioteca que alguien hubiera intentado ordenar con demasiada prisa. Entre las cubiertas hay huecos regulares, como si la ausencia de un volumen fuera tan significativa como su presencia. En los lomos se distinguen etiquetas de distintas épocas; algunas resultan familiares, otras requieren detenerse y averiguar a qué pertenecen. No hay un guardián que indique cuál debe abrirse primero. En este lugar, leer un registro supone también preguntarse quién lo escribió, para qué y qué podía conocer en aquel momento. El recorrido comienza con el objeto ficticio {object}, pero ese nombre no es una conclusión: es una invitación a mirar con atención.',
  rootParagraph2:
    'Al fondo, la arquitectura se bifurca. Una puerta promete una explicación breve y otra conduce a un corredor lleno de anotaciones contradictorias. Es tentador reunir las frases más convincentes en una sola historia y declararse satisfecho. Sin embargo, una coincidencia entre dos relatos no demuestra necesariamente que sus autores hayan observado la misma cosa. Puede tratarse de una copia, de una costumbre o de una interpretación repetida. Lleva contigo una libreta imaginaria y distingue lo que has leído de lo que crees recordar. Si el camino termina en una pared, podrás volver sobre tus pasos, pero ninguna lectura te garantiza encontrar una salida. La experiencia consiste también en reconocer cuándo una pregunta todavía no tiene respuesta.',
  dormiaNarrative:
    'La sala del administrador que nunca dormía tiene una serenidad casi incómoda. El reloj de la pared proporciona una imagen clara del paso del tiempo, mientras los estantes sugieren una actividad que podría haber continuado aun en ausencia de su dueño. Aquí conviene resistir el impulso de confundir movimiento con voluntad. Una rutina y una decisión humana pueden producir resultados visualmente semejantes. Lee los documentos de esta sala atendiendo al origen de cada inscripción; pregunta qué cambiaría en tu interpretación si una tarea hubiese sido automática. Una hipótesis útil admite la posibilidad de ser refutada.',
  despertabaNarrative:
    'En la sala siguiente domina una luz opaca que no alcanza todos los rincones. Desde la entrada parece posible abarcar el espacio entero, pero cuanto más te acercas a las paredes, más evidente resulta que cada ventana muestra una perspectiva parcial. Imagina a dos observadores que describen la misma jornada desde umbrales diferentes. Ambos pueden ser sinceros y, sin embargo, ofrecer descripciones incompatibles. La ausencia de una anotación no basta para demostrar que el acontecimiento nunca existió. Lee despacio y conserva por separado las preguntas que dependerían de otras fuentes.',
  parteNarrative:
    'El parte de ausencia descansa en una mesa de lectura, rodeado de espacios reservados para anotaciones. El aparente orden de las páginas invita a contar una historia lineal, como si la posición de cada hoja fuese también su momento de escritura. Pero un índice organiza documentos, no necesariamente los sucesos a los que se refieren. El ejercicio consiste en releer cada referencia sin completar sus silencios por intuición. ¿Qué distinguiría un recuerdo redactado más tarde de una observación contemporánea? ¿Qué harías si una comparación exigiera una fuente ausente? Es legítimo terminar la lectura con una pregunta pendiente.',
  pieCompletoNarrative:
    'El corredor de los reflejos está hecho para que el visitante se reconozca antes de reconocer a los demás. Cada frase parece ofrecer una continuación natural y resulta fácil confundir la fluidez de ese diálogo con la exactitud de su contenido. No es necesario aceptar ni rechazar por completo lo que devuelve el espejo: puedes examinar cada afirmación con paciencia. Una explicación elegante puede ocultar una premisa que nadie ha comprobado. Antes de seguir una voz familiar, separa las palabras que proceden de una lectura de aquellas que nacieron de tu propia expectativa.',
  pieCedoNarrative:
    'A diferencia del corredor anterior, esta estancia deja un amplio espacio entre sus mesas. Esa distancia parece invitar a escuchar opiniones que todavía no se han reconciliado. La conversación no necesita terminar en acuerdo inmediato, y hacer una pausa no es una falta. Examina cada documento por sus propias características y no por el prestigio de quien parezca haberlo escrito. Busca el contraste independiente sin convertir una repetición en una confirmación adicional. Si dos explicaciones siguen siendo plausibles, describe qué observación permitiría distinguirlas. Una buena defensa también sabe reconocer sus límites.',
  extraFileContent:
    'CUADERNO DE LECTURA · REFLEXIÓN FICTICIA, NO PRUEBA\n\nEn el laberinto de las ideas hay una diferencia sutil entre explorar una posibilidad y afirmar que aquello que imaginamos ocurrió. El nombre {object} proporciona un comienzo al relato, no una certeza. Cada sala presenta una situación en la que una apariencia puede admitir varias interpretaciones. No es un examen de velocidad: el tiempo que dediques a leer puede permitirte advertir matices que una primera mirada deja escapar.\n\nConviene organizar el cuaderno en tres apartados. En el primero escribe sólo las observaciones que puedes atribuir a un documento concreto, sin convertir una paráfrasis en una cita. En el segundo anota las interpretaciones, incluso aquellas que compiten entre sí. En el tercero reserva espacio para las preguntas que necesitarían una comprobación independiente. Esta separación no impide la imaginación; le concede un lugar distinto del que ocupa la prueba.\n\nAl volver a una página, quizá adviertas que una palabra había orientado tu lectura sin que fueras consciente de ello. No hace falta ocultar esa corrección. Defender una conclusión exige poder explicar por qué la sostienes y también qué te haría abandonarla. El viaje no promete una respuesta final. Una duda bien formulada puede constituir un aprendizaje más importante que una salida encontrada por casualidad.',
} as const;

export type AcademicReadingKey = keyof typeof readings;

export function academicReading(key: AcademicReadingKey, fictionalObject: string): string {
  return readings[key].replaceAll('{object}', () => fictionalObject);
}

export function selectAcademicReading(key: AcademicReadingKey, value: unknown, fallback: string) {
  const text = typeof value === 'string' ? value.replace(/<think>[\s\S]*?<\/think>/gi, '').trim() : '';
  const min = key === 'extraFileContent' ? 900 : key.startsWith('root') ? 450 : 350;
  const max = key === 'extraFileContent' ? 4200 : 2200;
  const good =
    text.length >= min &&
    text.length <= max &&
    !isNarrativeTemplate(text) &&
    /[.!?…][»”"')\]]?$/u.test(text) &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(text);
  return { text: good ? text : fallback, usedFallback: !good };
}
