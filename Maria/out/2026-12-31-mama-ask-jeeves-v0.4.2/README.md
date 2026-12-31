# Mama Ask-Jeeves · Cátedra Cloud 0.4.2 — Camelot
Sustituye la candidata Excalibur 0.4.1, que abortó sin cambios. El motor live y el despacho residen en Camelot, /srv/t42-mama; Excalibur conserva sus tres motores 127.0.10.1 y los exporta por la pasarela WireGuard 10.42.6.1:17001/17003/17005. No se cambia Excalibur. El panel 05 se titula Mama Ask-Jeeves; la edición humana y API globales no dependen de la disponibilidad de los propios.

En Camelot:
```bash
sha256sum -c SHA256SUMS
tar -xzf MAMA-ASK-JEEVES-CAMELOT-v0.4.2.tar.gz
sudo bash mama-catedra-0.4.2/deploy/apply-camelot.sh
```
URLs previstas: https://labyrinth.t42.pro/mama-catedra/ y https://fox.malapinta.es/mama-catedra/, mapa dentro de /mama-catedra/mapa/. Los motores propios requieren acceso desde la red autorizada directamente a Camelot, no se conceden por la IP del proxy Excalibur. Las API globales requieren clave propia. No se toca el juego, servicios existentes, bases ni máquinas virtuales. La pasarela escucha sólo en loopback. El instalador verifica los vhosts, los modelos por /v1/models (sin inferencia), los dos dominios HTTPS y revierte la configuración si falla. La ejecución real queda pendiente.

Corrección de empaquetado: package.json local type=commonjs, probado bajo repositorio padre type=module. No se cambia el motor ni los archivos JS del juego.

Corrección de despliegue del mapa: instalación de directorio 0755 y archivos 0644 como root, sin preservar atributos del origen; verificación de lectura por el servicio antes de modificar Nginx.
