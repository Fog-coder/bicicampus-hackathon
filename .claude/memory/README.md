# Memoria compartida del equipo

Lo que el sistema de agentes ha decidido y aprendido, versionado en git para que lo lea cualquier persona o agente, en cualquier máquina. La memoria personal de Claude Code (`~/.claude/`) no se comparte: lo que deba saber el equipo va aquí.

| Fichero | Qué guarda | Quién escribe | Quién lee |
|---|---|---|---|
| `decisiones.md` | Decisiones de diseño y de alcance que no están en las épicas ni en las specs, con su motivo | `/ciclo` (decisiones tomadas en las puertas humanas) y las personas | story-creator, spec-creator, code-reviewer |
| `glosario.md` | Cómo se llama cada concepto del dominio en el código: tabla, endpoint y capacidad de OpenSpec | `/ciclo`, cuando una spec aprobada introduce un nombre nuevo | spec-creator, code-writer |
| `lecciones.md` | Fallos del propio sistema de agentes y cómo se corrigieron | `/ciclo` al terminar (a partir de los informes de revisión) y las personas | quien mejore los agentes (retrospectiva) |

## Reglas

- **Una línea por entrada**, con fecha y enlace (issue, PR o fichero). Si hace falta más, enlaza el fichero donde está el detalle.
- **Solo añadir.** Una decisión que cambia se marca `~~tachada~~ (sustituida por …)` y se añade la nueva.
- **No duplicar fuentes de verdad.** El comportamiento está en `openspec/specs/`, el dominio en `docs/epicas/E0.md` y los patrones de código en las skills. Aquí solo va lo que no cabe en ninguno de esos sitios.
- **Cortos.** Cada fichero por debajo de ~80 líneas: los agentes los leen en cada ciclo y el contexto se paga.
- Nunca secretos, tokens ni datos personales reales.
