# T42 3.1.0-rc.1 · Mama Office, dos mesas

Candidata aprobada para publicación de código. **La activación en Camelot es un paso separado.** Compatible con el protocolo de la partida y las VMs 3.0.

- Presets voluntarios y despacho de preparación: mapa cardinal de 48 ramas / 67 conexiones; taxonomía Mechanical Intelligence 1.6.0 con 180 etiquetas activas. Puck usa orientación pedagógica validada, no puntuaciones ni notas del tutor.
- El jugador sigue tomando decisiones. El diálogo de forja suspende los controles en la pestaña activa durante la recreación. Una concesión VM activa o una reserva en curso impide una recreación protegida; no se cambia el disco en caliente.
- Conserva el arreglo de las ilustraciones por disciplina. No habilita sustitución selectiva de pruebas selladas ni tutoría live todavía.

[Especificación y fuentes](../2027-01-01-mama-forja-preliminar/README.md). 73 pruebas automatizadas aprobadas (4 + 69), compilación Vite correcta. Los modelos se probaron con contratos simulados; falta aceptación interactiva en el despliegue real.

## Actualizar Camelot

Guardar la partida y cerrar su terminal. Desde un checkout de esta revisión:

```bash
[[ $(hostname -s) == camelot ]] && mountpoint -q /srv || { echo 'Sólo Camelot, con /srv montado'; exit 2; }
sudo bash Maria/out/2027-01-01-release-3.1/apply.sh --apply
```

El script exige como base el build RC1 de lectura limpia con `profile-scenes-v1`; comprueba las huellas de cada fichero modificado. Si npm de Camelot ha cambiado únicamente los indicadores dev/libc de paquetes opcionales específicos de plataforma, se verifica que el grafo y todas las integridades coincidan y se conserva su lock local, actualizando sólo las dos versiones raíz. Una diferencia de dependencia, versión, integridad o ABI incompatible bloquea la instalación. Comprueba la autoridad de la VM y lease idle antes de compilar y justo antes de reiniciar. Compila y prueba con el config de referencia en un área aislada bajo /srv; mantiene intacta la configuración real, credenciales, archivos públicos de expedientes, base de datos, servicios de Mama Office, gateway y otras VMs. Sólo el servicio narrativo se reinicia; conserva los bundles anteriores y revierte código e índice en caso de error.

Éxito esperado:
- `/api/health`: `version: 3.1.0-rc.1`, `buildId: t42-v3.1.0-rc.1-mama-forja-2027-01-01`, `mamaWorldPreparationVersion: t42-mama-world-intent-v1`, `sceneImageVersion: profile-scenes-v1`.
- `T42 3.1.0-rc.1 ACTIVA` en consola.

Luego recargar y abrir **Mama Office → Cátedra → Preparar el próximo mundo**. Verificar libre, preset dirigido, exportar/importar orientación, volver a jugar sin cambiar pruebas y abrir el diálogo de recreación. No iniciar una reconstrucción como prueba si existe una VM en uso. La versión 3.1 no modifica el motor de tutoría: esa fase se desarrollará separadamente, con consentimiento, observación no invasiva y aprobación humana de las sugerencias de Mariane.

## Recuperación

El repositorio por defecto contiene el código íntegro. Los respaldos locales de la actualización quedan en /srv/fox-recovery/patches; no hay migración destructiva ni cambio de rutas. Versiones del protocolo y del juego se mantienen separadas: la revisión del software se declara en el propio código, no depende de la versión escrita en un config local histórico.
