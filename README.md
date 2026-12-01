# BiciCampus · repo del equipo

**NTT DATA x UPV Agentic Engineering Hackathon** · 1–3 diciembre 2026

Este es el repo de vuestro equipo, generado desde el template del hackathon. Aquí vive todo lo que construyáis: el código de BiciCampus, los agentes, las skills, los comandos, las specs y las evidencias.

## Antes del día 1 (obligatorio)

1. Instalad **Node.js 22 LTS**, **Git**, **GitHub CLI** (`gh`) y **Claude Code**. Seguid la guía de prerrequisitos que os enviamos por correo.
2. Instalad OpenSpec en vuestra terminal: `npm install -g @fission-ai/openspec@latest`.
3. `gh auth login` y `git clone <este repo>`.
4. Desde la raíz del repo: `claude`. Iniciad sesión con la **cuenta o clave del hackathon** y ejecutad **`/setup`** hasta ver **LISTO**.
5. **Una sola persona** del equipo ejecuta `openspec init` (eligiendo Claude Code), hace commit y push. El resto hace `git pull`.

## Qué incluye y qué no

| Incluido | Lo creáis vosotros |
|---|---|
| `.claude/settings.json`: seguridad, modelos y statusline de coste | Agentes, skills y comandos (salvo `/setup`) |
| `.claude/hooks/budget.js`: control de presupuesto | `CLAUDE.md` (con `/init` cuando haya código) |
| `.claude/commands/setup.md`: comprobación del entorno | `apps/api`, `apps/web` (ver `stack-y-estandares.md`) |
| `.claude/hints/`: reglas del hackathon | Specs OpenSpec, historias de usuario |
| `.github/`: CI y plantilla de historia de usuario | `docs/evidencias/*` |

## Reglas básicas

- **El producto no lleva IA.** La IA es vuestra herramienta de construcción.
- Solo cuenta lo que esté en `main` el **día 3 a las 17:30**.
- No debilitéis `.claude/settings.json` ni los hooks. Vuestros ajustes van en `.claude/settings.local.json`.
- Nunca commiteéis claves ni `.env`.
- Modelos permitidos: Haiku, Sonnet y Opus (ver `modelos-y-presupuesto.md`).

Empezad por `.claude/hints/00-empieza-aqui.md`.
