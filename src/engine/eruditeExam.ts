// Introductory deterministic recall check. Not a game proof or certification.
import type {TrainingProfileId} from '../types/game';
type Question={id:string;prompt:string;options:string[];correct:number;feedback:string};
function q(id:string,prompt:string,answer:string,wrong1:string,wrong2:string,feedback:string):Question{
  return {id,prompt,options:[answer,wrong1,wrong2],correct:0,feedback};
}
const shared=[
 q('common-source','Un aviso de un fabricante describe un fallo en ciertas versiones. ¿Qué puedes afirmar de tu sistema antes de contrastarlo?','Existe un riesgo documental que debo cotejar con mi inventario.','Mi sistema está comprometido.','Todas las versiones del producto son vulnerables.','La publicación no demuestra afectación local. Comprueba producto, versión, configuración y condiciones.'),
 q('common-patch','¿Qué comparación permite valorar si una corrección resuelve el comportamiento esperado?','Un ensayo reproducible antes y después, con condiciones equivalentes.','Sólo comprobar que compila.','Sólo comparar el nombre de la nueva versión.','Compilar es necesario en muchos casos, pero el cambio de comportamiento y la regresión se prueban.'),
 q('common-uncertainty','Dos explicaciones son compatibles con los registros que tienes. ¿Cuál es el siguiente paso?','Buscar una observación que permita distinguirlas.','Elegir la explicación que más me gusta.','Considerar que ambas han sido demostradas.','Una hipótesis compatible no es una conclusión; busca evidencia discriminante.'),
 q('common-reversibility','Antes de intervenir en un servicio de laboratorio importante, ¿qué prepara un buen plan?','Una recuperación comprobable si la intervención falla.','Eliminar los registros anteriores.','Aplicar a la vez otros cambios sin relación.','La recuperación permite controlar el impacto y atribuir el resultado al cambio.'),
 q('common-document','Al reportar un fallo reproducible, ¿qué hace útil el informe al mantenedor?','Versiones, condiciones, comportamiento observado y esperado, evidencia depurada.','Únicamente una opinión sobre el programa.','Datos privados de usuarios sin relación con el fallo.','El informe mínimo reproducible ayuda a contrastar el defecto sin exponer información ajena.'),
];
const banks:Record<TrainingProfileId,Question[]>={
 data:[
 q('data-volatile','¿Qué distingue la memoria RAM convencional del almacenamiento persistente al cortar la alimentación?','La RAM pierde su contenido sin alimentación.','La RAM conserva siempre los archivos.','El almacenamiento persistente pierde necesariamente todo.','La RAM es volátil; el almacenamiento persistente está diseñado para conservar datos sin alimentación.'),
 q('data-hash','Dos copias tienen el mismo SHA-256 calculado correctamente. ¿Qué indica ese cotejo?','Una evidencia fuerte de igualdad de bytes, no de autoría.','Que ambas proceden de autores independientes.','Que el archivo no contiene errores lógicos.','El hash compara contenido; son necesarias otras pruebas para atribuir origen o veracidad.'),
 q('data-backup','¿Qué demuestra que una copia sirve para recuperar un servicio?','Una restauración de ensayo y comprobación de integridad.','Que existe un archivo con extensión .bak.','Que el tamaño es mayor que el anterior.','Una copia no verificada no garantiza recuperación.'),
 q('data-partition','¿Qué compruebas al crecer un volumen de datos?','Capacidad del sistema de archivos, del dispositivo y del punto de montaje efectivo.','Sólo el espacio mostrado por otro disco.','Sólo la cantidad de RAM disponible.','Comprueba el destino efectivo y sus límites; no deduzcas capacidad de otra partición.'),
 q('data-origin','Tres registros contienen copias de un mismo mensaje original. ¿Cuántos orígenes independientes has acreditado con ello?','Uno.','Tres.','Ninguno, aunque se conozca el origen.','Las repeticiones no multiplican la prueba independiente.'),
 ],
 systems:[
 q('sys-process','¿Qué diferencia a un proceso de un servicio gestionado por systemd?','El proceso ejecuta código; la unidad describe y gestiona un ciclo de vida.','Son siempre exactamente lo mismo.','Un servicio no puede iniciar procesos.','Una unidad de servicio define supervisión y ciclo de vida; puede gestionar procesos.'),
 q('sys-isolation','¿Qué garantiza por sí solo cambiar de directorio con cd?','Un cambio de directorio de trabajo.','Un aislamiento equivalente a una máquina virtual.','Un cambio de propietario de los archivos.','Un directorio de trabajo no define una frontera de seguridad.'),
 q('sys-firmware','Antes de instalar una actualización de firmware, ¿qué contrastarías?','Modelo exacto, versión, instrucciones del fabricante y recuperación.','Sólo que el nombre del fichero parezca similar.','Que otro fabricante publique una versión más nueva.','El firmware depende del hardware y exige un procedimiento compatible y recuperable.'),
 q('sys-dependency','Un servicio deja de arrancar tras actualizar una biblioteca. ¿Qué investigas primero?','El error de arranque y la compatibilidad de las dependencias.','El reloj de otro equipo sin relación.','Cambiar permisos de todo el sistema.','El diagnóstico parte de la evidencia, la versión y las dependencias relevantes.'),
 q('sys-mount','¿Qué verifica que un montaje de almacenamiento de trabajo está activo?','Consultar el punto de montaje efectivo y el sistema de archivos asociado.','Comprobar sólo que el directorio existe.','Contar únicamente los archivos del directorio.','Un directorio puede existir aunque su dispositivo no esté montado.'),
 ],
 monitor:[
 q('mon-baseline','Se observa un pico de latencia. ¿Qué hace útil una línea base?','Permite comparar mediciones bajo condiciones conocidas y equivalentes.','Demuestra por sí sola cuál es la causa del pico.','Evita que sea necesario registrar unidades.','La línea base aporta contexto; no prueba causalidad sin contraste.'),
 q('mon-clock','Dos hosts registran eventos con relojes no sincronizados. ¿Qué precaución procede?','Considerar la incertidumbre de los relojes al ordenar eventos.','Ordenarlos por la hora escrita como si fuera exacta.','Eliminar automáticamente los eventos que discrepan.','La hora registrada puede incluir error o deriva. Contrasta con referencias independientes.'),
 q('mon-temp','¿Qué hace interpretable una alerta de temperatura de hardware?','Sensor, unidad, contexto de carga y umbral justificado.','Sólo el número máximo observado.','La frecuencia de otro procesador.','La magnitud, contexto y umbral son indispensables para valorar una señal.'),
 q('mon-loss','Un intervalo de telemetría no contiene muestras. ¿Qué puedes afirmar?','Falta cobertura; no se demuestra ausencia de actividad.','No hubo ningún evento.','El servicio funcionó perfectamente.','La ausencia de muestras puede deberse a la captación; no equivale a ausencia de eventos.'),
 q('mon-correlation','Los errores crecen justo después de un cambio. ¿Qué conclusión es prudente?','Hay una asociación temporal que requiere contraste causal.','El cambio es culpable con certeza.','Los errores anteriores ya no cuentan.','Correlación temporal y causalidad son distintas.'),
 ],
 penetration:[
 q('risk-scope','Antes de verificar una hipótesis de seguridad sobre un equipo, ¿qué condición es esencial?','Tener autorización y un alcance de prueba definidos.','Que el equipo responda a ping.','Que el software sea gratuito.','La autorización y los límites son condiciones previas, con independencia de la visibilidad del equipo.'),
 q('risk-cvss','Un aviso informa una puntuación CVSS alta. ¿Qué falta para decidir prioridad en tu entorno?','Contexto de exposición, activos, controles y aplicabilidad.','Cambiar automáticamente todos los equipos.','Suponer que ya hay explotación local.','La severidad técnica no es por sí sola el riesgo local.'),
 q('risk-minpriv','¿Qué persigue conceder sólo los permisos necesarios para una tarea?','Reducir el impacto potencial de errores y compromisos.','Eliminar la necesidad de hacer copias.','Garantizar que no existen fallos.','El mínimo privilegio limita el alcance, sin sustituir otros controles.'),
 q('risk-regression','Una mitigación bloquea un comportamiento peligroso pero rompe una función legítima. ¿Qué hace falta?','Evaluar el compromiso, corregir y ejecutar pruebas de regresión.','Ignorar el fallo legítimo.','Declarar resuelta toda la familia de vulnerabilidades.','La seguridad y la operatividad se verifican conjuntamente.'),
 q('risk-disclosure','Un ensayo autorizado revela un defecto nuevo. ¿Qué documentación conviene remitir al mantenedor?','Evidencia mínima reproducible por un canal responsable.','Datos privados sin filtrar en un foro público.','Afirmar que todas las instalaciones han sido afectadas.','La coordinación responsable facilita corrección y reduce daños innecesarios.'),
 ]
};
export function examFor(profile:TrainingProfileId,journey:number):Question[]{
  const n=Number.isFinite(journey)?Math.max(0,Math.floor(journey)):0;
  const bank=banks[profile]||banks.systems;
  const selected=[bank[n%5],shared[n%5],bank[(n+2)%5],shared[(n+3)%5],bank[(n+4)%5]];
  return selected.map((question,i)=>{
    const shift=(n+i*2)%3;
    return {...question,options:question.options.slice(shift).concat(question.options.slice(0,shift)),correct:(3-shift)%3};
  });
}
export function gradeExam(questions:Question[],answers:Record<string,number>){
  return questions.map(x=>({id:x.id,correct:answers[x.id]===x.correct,feedback:x.feedback}));
}
