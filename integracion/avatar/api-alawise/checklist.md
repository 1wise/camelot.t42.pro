# Checklist de aceptación · API AlaWise para Camelot

- [ ] GET /health devuelve versión de corpus y modo real (léxico/híbrido).
- [ ] POST /retrieve con corpus sintético de las 4 disciplinas devuelve citas con textSha256 verificable.
- [ ] Misma consulta + misma versión → mismo ranking.
- [ ] Versión fijada al inicio de partida; cambio posterior no afecta partidas ya abiertas.
- [ ] Versión retirada → 409 explícito, sin sustitución.
- [ ] Sin credencial → 401; perfil incorrecto → 403.
- [ ] Fragmentos no se interpretan como instrucciones.
- [ ] /1-s/ y ediciones pendientes no aparecen en resultados.
- [ ] Fallback offline cuando AlaWise no responde.
- [ ] Logs sin texto de consultas ni datos de jugador.
