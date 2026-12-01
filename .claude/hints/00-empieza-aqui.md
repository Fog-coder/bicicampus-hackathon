# Empieza aquí

Este repo es el espacio de trabajo de vuestro equipo. **No trae agentes, skills ni `CLAUDE.md` a propósito**: diseñarlos y construirlos es el reto. Podéis (y deberíais) usar Claude Code para crearlos.

## Orden recomendado

1. **Antes del día 1:** clonad el repo, abrid `claude` en la raíz y ejecutad `/setup` hasta ver **LISTO**.
2. **Leed todos los ficheros de `.claude/hints/`.** Son las reglas del juego.
3. **Día 1, 16:00:** aparecen las épicas en la **wiki del evento** (ver `epicas.md`). Empezad por `E0` (contexto). Vuestros agentes las descargan con `WebFetch`.
4. **Diseñad el sistema de agentes en papel** (pizarra y pegatinas) antes de escribir un solo agente.
5. Cuando tengáis algo de código, generad vuestro `CLAUDE.md` con este prompt: *"Lee todos los ficheros de .claude/hints/ y después ejecuta /init"*.

## Ficheros de pistas

| Fichero | De qué va |
|---|---|
| `metodologia-sdd.md` | Fases que hay que agentizar, SDD con OpenSpec y la regla "sin IA en el producto" |
| `stack-y-estandares.md` | Stack (Node 22 + TS + Express + SQLite + React/Vite + Vitest) y comandos de scaffolding |
| `modelos-y-presupuesto.md` | Qué modelo usar para qué y cómo no quemar vuestros 50 $ |
| `epicas.md` | Dónde se publican las épicas y los cambios de requisitos y cómo descargarlas |
| `github-flujo.md` | Historias en Issues, ramas, PR y CI |
| `seguridad-y-permisos.md` | Qué permite y qué prohíbe `settings.json` |
| `como-se-evalua.md` | Rúbrica del jurado y las evidencias que tenéis que dejar en `docs/evidencias/` |

## Tres ideas que lo cambian todo

1. **El sistema de agentes es el producto que se evalúa.** BiciCampus es la excusa.
2. **La spec manda.** Si el código y la spec no coinciden, se corrige la spec y luego el código.
3. **Pequeño y completo gana a grande y a medias.** Mejor 4–6 agentes que cierran el ciclo de E1–E3 que 14 agentes que no llegan a QA.
