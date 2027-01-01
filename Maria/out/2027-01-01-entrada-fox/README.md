# Entrada a la saga — 2027-01-01

Sobre el corte 19feb215: el Tomo I FOX es el primer paso visible en la portada,
con enlace real al libro de aventuras y al tablero, ambos en pestaña nueva.
Guardar/recuperar queda inmediatamente después. La acreditación conserva las
tres acciones existentes, y la mesa Ei-go-1 se presenta como práctica opcional
después de la puerta de ingreso; no se cambian los mecanismos de acceso,
traspasos, pruebas, navegación interna ni partidas guardadas.

Aplicar únicamente en Camelot, con /srv montado y el parche Partidas ya activo:
`sudo bash Maria/out/2027-01-01-entrada-fox/apply.sh --apply`.
El instalador coteja hashes, prueba y compila una candidata, conserva los
recursos anteriores, hace copia y cambia el HTML de forma atómica, verifica
la salud y el PID invariantes; sin reiniciar Laberinto, gateway ni VM.
