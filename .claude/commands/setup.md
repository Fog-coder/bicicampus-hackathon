---
description: >
  Ejecútalo antes del hackathon y cada vez que algo "deje de funcionar". Comprueba Node, npm, git,
  GitHub CLI, acceso a los issues del equipo y a la wiki de épicas, OpenSpec (CLI y skills), los puertos locales, el
  control de presupuesto y el estado del scaffolding. Solo lectura: no instala nada.
allowed-tools: Read Glob Grep Bash(node --version) Bash(npm --version) Bash(git --version) Bash(git remote -v) Bash(gh --version) Bash(gh auth status*) Bash(gh repo view*) Bash(gh issue list *) WebFetch(domain:salvador-manzanera-ntt.github.io) Bash(openspec --version) Bash(node .claude/hooks/budget.js report) Bash(npm view *) Bash(ls *)
---

Comprueba el entorno de este repo en el orden de abajo. Para cada punto da **PASS / WARN / FAIL** y, si falla, la solución exacta en una línea. **No intentes arreglar nada tú**: los alumnos instalan en su terminal normal, fuera de Claude Code.

Envuelve lo que use la red en `timeout 30` y, si se agota, informa **TIMEOUT** como estado propio.

## 1. Claude Code y modelo

- Lee `.claude/settings.json`: debe ser JSON válido, tener `permissions.deny`, los hooks `SessionStart` y `PreToolUse` y la `statusLine`. Si falta algo → **FAIL**: la línea base de seguridad y presupuesto no está activa.
- Recuerda al usuario que ejecute `/status` y compruebe que la cuenta o clave es **la del hackathon** (crédito de 50 $), no una personal.
- Comprueba que el modelo es Sonnet. Si no, sugiere `/model sonnet`.

## 2. Node y npm

- `node --version` debe ser **≥ 22**. OpenSpec exige ≥ 20.19, pero el template asume 22 LTS. Si es menor → **FAIL**: instala Node 22 LTS desde nodejs.org o con `nvm install 22`.
- `npm --version` → PASS si responde.
- `timeout 30 npm view vitest version` → comprueba el acceso al registro npm. Si falla → **FAIL (red/proxy)**.

## 3. Git y GitHub

- `git --version` y `git remote -v`: el remoto debe apuntar al repo del equipo en `github.com`.
- `gh --version`. Si falta → **FAIL**: instala GitHub CLI (cli.github.com).
- `gh auth status`. Si no hay sesión → **FAIL**: ejecuta `gh auth login` en tu terminal.
- `gh repo view --json nameWithOwner,viewerPermission`: el permiso debe ser `WRITE`, `MAINTAIN` o `ADMIN`.
- `gh issue list --limit 5`: comprueba que podéis leer los issues del repo (ahí irán vuestras historias). Si falla → **FAIL**.
- **Wiki de épicas.** Lee la URL de `.claude/hints/epicas.md` y haz `WebFetch` de `<URL>epicas/index.json`. Si responde con épicas → **PASS**. Si responde 404 o con la lista vacía antes del día 1 → **PASS (aún no publicadas)**. Si no hay conexión o el dominio no está permitido → **FAIL (red/permisos)**.

## 4. OpenSpec

- `openspec --version`. Si falta → **WARN**. En tu terminal, fuera de Claude Code: `npm install -g @fission-ai/openspec@latest`.
- Busca con Glob las skills y comandos de OpenSpec en el proyecto (`.claude/skills/openspec-*/SKILL.md`, `.claude/commands/opsx/*.md`) y en el usuario (`~/.claude/skills/openspec-*`).
  - Si no hay nada → **WARN**. En tu terminal, desde la raíz del repo: `openspec init` y elige **Claude Code**. Después reinicia Claude Code y vuelve a lanzar `/setup`.
  - Recomienda la instalación **en el proyecto** y commitearla, para que todo el equipo use las mismas skills ("skills distintas para el mismo objetivo dan resultados distintos").
- Si existe `openspec/`, lista los cambios activos y archivados (lee la carpeta; no ejecutes nada que escriba).

## 5. Puertos y scaffolding

- Si existen `apps/api/package.json` y `apps/web/package.json` → **PASS**. Si no → **INFO**: todavía no está el scaffolding; los comandos están en `.claude/hints/stack-y-estandares.md`.
- Recuerda los puertos acordados: API `3001` y web `5173`.

## 6. Presupuesto

- `node .claude/hooks/budget.js report` → muestra cuánto lleva consumido esta máquina.
- Explica la statusline: 🟢 < 70 %, 🟠 70–90 %, 🔴 ≥ 90 %. Por encima del 90 %, lanzar un subagente pedirá confirmación.

## 7. Informe

Termina con una tabla:

```
## Setup · <repo>
| # | Check | Estado | Acción |
|---|-------|--------|--------|
```

Y una línea final: **LISTO** (sin FAIL) o **NO LISTO** (con la lista de FAIL). No hagas nada más.
