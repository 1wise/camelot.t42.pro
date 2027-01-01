# T42 3.1 · Seguimiento real de recreación

Corrige el caso observado en la captura del 1 de enero: la ventana de forja posterior se abría, pero los motores figuraban «En espera» mientras trabajaban porque se utilizaba la petición síncrona original.

Ahora las recreaciones posteriores usan el trabajo asíncrono acreditado, con seguimiento de las etapas reales enviadas por el servidor: Puck y Miniyo.v2 activos, resultado validado o respaldo local, Mariane en espera y expediente sellado. El indicador refleja hitos del servidor, no porcentaje de tokens. Se preservan la jornada, el contexto, las puntuaciones, el cuaderno, el alcance de Mama Office y la generación de ilustración desacoplada. No se promete persistencia del trabajo tras un reinicio del servicio.

La petición inicial lleva una identificación aleatoria, validada por propietario y parámetros: si la respuesta se pierde se puede recuperar el mismo trabajo. Tras la aceptación sólo se consulta su estado, sin volver a lanzar una forja. Se reintentan consultas transitorias y se informa de incertidumbre si el trabajo no se puede recuperar. Los estados finales reflejan también el respaldo por JSON no válido. No se registra el contenido docente personal ni se expone la credencial del trabajo.

Verificación: 76 pruebas (4 + 72), con servidor HTTP y motores simulados; prueba de reintento con misma solicitud, rechazo de parámetros diferentes, consulta de avance y negativa a relanzar una mutación al perder el estado. Prueba visual real pendiente.

Aplicar solamente cuando **haya terminado la forja visible y la partida esté guardada/cerrada**, en Camelot con /srv montado:

```bash
sudo bash Maria/out/2027-01-01-forge-progress/apply.sh --apply
```

Preflight y rollback del código e índice. Conserva el package-lock local (no cambian dependencias), la configuración y VMs. Sólo reinicia el servicio narrativo; el indicador de versión en /api/health es `forgeProgressVersion: tracked-recreation-v1`. No toca otros servicios ni realiza una nueva forja. El servidor continúa siendo 3.1.0-rc.1.
