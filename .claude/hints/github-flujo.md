# Flujo en GitHub

## Issues

- Las **épicas** no están en Issues: la organización las publica en la wiki del evento (ver `epicas.md`). **No las editéis.**
- Vosotros (o mejor, vuestro agente de requisitos) cread las **historias** como issues nuevos con la plantilla *Historia de usuario* (label `historia`):
  - Título: `[US-<n>] <verbo + objeto>`, p. ej. `[US-7] Reportar una incidencia`.
  - En el cuerpo: `Parte de la épica <ID>` (por ejemplo `Parte de la épica E2`), el fichero donde guardasteis la épica y criterios de aceptación en Gherkin.
- Labels sugeridas: `historia`, `prioridad:*`, `estimacion:S|M|L` y `estado:listo|en-curso|qa|hecho`. Vuestro agente de planificación puede crearlas con `gh label create`.
- Opcional: un **GitHub Project** (tablero) del equipo.

## Ramas y PR

- `main` siempre en verde. **Solo cuenta lo que esté en `main` al congelar el código (día 3, 17:30).**
- Una rama por historia o change: `us-7-reportar-incidencia`.
- PR a `main` con `Closes #<historia>`. El CI tiene que estar en verde antes de fusionar.
- `git push` pide confirmación: es intencionado.

## Dónde se escribe qué

| Qué | Dónde |
|---|---|
| Épicas (las publica la organización) | Wiki del evento; copia íntegra en vuestro repo (`docs/epicas/`) |
| Historias | GitHub Issues |
| Specs | `openspec/` |
| Agentes, skills y comandos | `.claude/agents`, `.claude/skills`, `.claude/commands` |
| Memoria y decisiones | `.claude/memory/` o `docs/decisiones.md` |
| Evidencias para el jurado | `docs/evidencias/` |
