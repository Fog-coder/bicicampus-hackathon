# CLAUDE.md

Guía para Claude Code (y sus subagentes) en este repo. Las reglas completas están en `.claude/hints/`: si algo aquí choca con ellas, mandan las pistas.

## Qué es esto

Repo del equipo para el **NTT DATA x UPV Agentic Engineering Hackathon** (1–3 dic 2026). Construimos **BiciCampus** (préstamo de bicis y patinetes del campus de Vera) **mediante un sistema de agentes** con Spec-Driven Development (OpenSpec).

- **Lo que se evalúa es el sistema de agentes (60 %)**, no la app (15 %). Ver `.claude/hints/como-se-evalua.md`.
- **El producto no lleva IA.** La IA solo es la herramienta de construcción.
- Solo cuenta lo que esté en `main` el **día 3 a las 17:30**.

## Fuentes de verdad

| Qué | Dónde | Regla |
|---|---|---|
| Épicas | `docs/epicas/E0.md`…`E5.md` (copias íntegras de la wiki) | **No editarlas.** Trabajar siempre desde el fichero, no desde un resumen. |
| Cambios de requisitos | `CR1.md` (día 2, 17:45) y `CR2.md` (18:15) en la wiki, ver `.claude/hints/epicas.md` | Guardar íntegros en `docs/epicas/` y abrir un **change nuevo** de OpenSpec. No parchear código. |
| Comportamiento esperado | `openspec/specs/` | La spec manda: si spec y código difieren, se corrige la spec y después el código. |
| Historias de usuario | GitHub Issues, label `historia`, título `[US-<n>] <verbo + objeto>` | Cuerpo: `Parte de la épica <ID>`, ruta de la épica y criterios en Gherkin. |
| Decisiones, glosario técnico y lecciones | `.claude/memory/` (ver su README) | Versionado. Una línea por entrada, solo añadir. |
| Evidencias para el jurado | `docs/evidencias/` | Las cifras del pitch deben coincidir con las del repo. |

Contexto de dominio (roles, usuarios semilla, glosario y requisitos no funcionales): `docs/epicas/E0.md`. Datos de estaciones y flota: `docs/epicas/E1.md`. Orden de construcción: **E1 → E2 → E3 → E4** (E5 es *stretch*).

## Flujo de trabajo (SDD)

1. Requisitos: épica → historias (issues) con criterios Gherkin.
2. Planificación: prioridad, estimación y dependencias con labels (`prioridad:*`, `estimacion:S|M|L`, `estado:*`).
3. Implementación: un change OpenSpec por historia o grupo (`/openspec-propose` → `/openspec-apply-change` → `/openspec-archive-change`).
4. Calidad: tests que trazan a cada criterio y revisión de seguridad. **Quien escribe el código no lo valida.**
5. Entrega: docs, notas de versión y `docs/evidencias/`.

Trazabilidad obligatoria: épica → historia → criterio → spec → test → commit.

## Stack y comandos

Node 22 LTS · TypeScript estricto · Express 5 (API en `:3001`, prefijo `/api`) · SQLite con `better-sqlite3` (`apps/api/data/bicicampus.db`, git-ignored) · React + Vite (`:5173`, proxy `/api` → 3001) · Vitest + Supertest. Monorepo con npm workspaces: `apps/api`, `apps/web` y, opcionalmente, `packages/shared`.

> El scaffolding aún no existe. Comandos sugeridos en `.claude/hints/stack-y-estandares.md`.

Scripts raíz que espera el CI (`.github/workflows/ci.yml` ejecuta `npm ci`, `npm run build` y `npm test`):

```bash
npm run dev     # API + web
npm test        # todos los workspaces
npm run build
npm run seed    # carga datos semilla en SQLite
npx vitest run <fichero>   # un solo fichero: preferible mientras se itera
```

## Estándares de código

- Reglas de negocio en **funciones puras** en `apps/api/src/domain/`, con el reloj inyectado (`now: Date` como parámetro). Horas en `Europe/Madrid`.
- Validación de entrada con `zod` en cada endpoint.
- Errores de negocio: HTTP `409` o `422` con `{ code, message }`, usando **exactamente los códigos de las épicas** (son contrato).
- Importes en **céntimos enteros**; en la UI, euros con coma decimal.
- Un test por criterio de aceptación con el id en el nombre: `it('[US-12] CA2 rechaza …', …)`.
- UI en castellano, responsive, con labels y contraste suficientes.
- **Fuera de alcance:** login, JWT u OAuth (basta un selector de usuario de demo), mapa, GPS y tiempo real.
- Sin secretos ni `.env` en el repo. Sin dependencias que no se usen.

## Git y GitHub

- `main` siempre en verde. Una rama por historia o change (`us-7-reportar-incidencia`; tareas de mantenimiento con `chore/…`).
- PR a `main` con `Closes #<historia>` y el CI en verde antes de fusionar.
- `git push` y crear PR piden confirmación a propósito.

## Agentes, modelos y presupuesto

- ~50 $ por persona, sin recargas. Statusline: 🟢 < 70 %, 🟠 70–90 %, 🔴 ≥ 90 %.
- Modelo en el frontmatter de cada agente: **Haiku** para tareas mecánicas, **Sonnet** por defecto, **Opus** solo para decisiones difíciles y justificado en `docs/evidencias/`.
- Pasar a los subagentes **rutas de fichero, no contenido**. Como máximo 2–3 vueltas de corrección por bucle.
- Puertas humanas en los puntos críticos (aprobar historias, spec y veredicto de QA): un agente no se aprueba a sí mismo.
- Agentes en `.claude/agents/`, skills en `.claude/skills/` y comandos en `.claude/commands/`.

## Seguridad

- No modificar `.claude/settings.json`, `.claude/hooks/**`, `.github/workflows/**` ni `.git/**`. Los ajustes personales van en `.claude/settings.local.json`.
- Nunca leer ni escribir claves, tokens ni `.env*`.
- Para internet, `WebFetch` (dominios permitidos en `settings.json`). `curl` solo contra `localhost`.
