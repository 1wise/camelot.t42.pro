# Laberinto RC1 · ilustraciones por disciplina

Corrige dos problemas independientes de la partida: la selección Data / Systems / Monitor / Penetration eliminaba `reinventedScene` y las peticiones a SD 1.5 mezclaban decoraciones victorianas, arquitectura de laberinto y psicodelia incluso en fase lúcida. La captura del 1/01 muestra precisamente SD local y un techo abovedado.

- Cada disciplina mantiene su última historia e ilustración en memoria durante la partida. Una imagen solicitada antes de cambiar de pestaña llega a su disciplina original; una respuesta antigua no se aplica a otra partida o nueva escena. Se conserva la compatibilidad de guardado de textos con la versión anterior; las imágenes base64 **no** se guardan en localStorage, para no agotar la cuota (volver a cargar la página usa la ilustración de base hasta regenerar).
- SD recibe 12 composiciones temáticas (tres por perfil) con prioridad a la escena, semilla explícita, encuadre horizontal 576×320 compatible con múltiplos de 64 y negativo contra bóvedas/iglesias. La psicodelia se activa sólo con nivel >= 2. La reserva SVG también varía el escenario. Los datos de imagen de SD se validan y se reconoce el prefijo data URL correctamente.
- No cambia el motor narrativo, filtros formativos, pruebas, credenciales, autoridad VM, RAG ni API de modelos. No se cambia el identificador del build; la salud añade `sceneImageVersion: profile-scenes-v1`.

Pruebas: 57 anteriores (4 + 53), 5 nuevas (memoria, proyección, doce composiciones, base64, contrato HTTP real con SD simulado); Vite compila. No se ha generado una imagen real desde Camelot en la prueba.

## Aplicación

Cerrar la partida y la terminal SSH primero. Desde el checkout fijado a este commit, ejecutar en Camelot `sudo bash Maria/out/2027-01-01-ilustraciones/apply.sh --apply`. Preflight verifica hashes de la base, montaje /srv, gateway, lease idle, VM apagada. Compila en un directorio separado en /srv; guarda copia, publica los archivos y reinicia **sólo** el servicio narrativo, mantiene gateway/VM y recursos anteriores. Se comprueba el indicador nuevo y la portada por HTTPS; rollback si falla.

Tras recargar la página, usar «Nueva imagen IA» en cada disciplina, regresar a una anterior y comprobar que conserva exactamente la ilustración. No iniciar una nueva jornada para esta comprobación.
