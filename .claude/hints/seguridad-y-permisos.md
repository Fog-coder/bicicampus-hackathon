# Seguridad y permisos

`.claude/settings.json` es la línea base común del evento. Se commitea para que todo el equipo, y todos los subagentes, tengan las mismas reglas.

## Se ejecuta sin preguntar

- Node y npm: `npm ci`, `npm install` (sin argumentos), añadir dependencias de desarrollo, `npm run|test|audit`, `npx vitest|tsc|vite|tsx|eslint|prettier|playwright test`.
- OpenSpec: `list`, `show`, `validate`, `status`, `instructions`, `archive`, `view`.
- Git local: `status`, `diff`, `log`, `add`, `commit`, ramas.
- GitHub: leer, crear y comentar issues, crear labels, ver runs del CI y PRs.
- `curl` solo contra `localhost` o `127.0.0.1`.
- `WebFetch` a la documentación del stack (React, Vite, Vitest, Express, Node, MDN, TypeScript, npm, OpenSpec, Claude) y a **la wiki del evento**, donde se publican las épicas.
- Editar `apps/`, `packages/`, `docs/`, `openspec/`, `.claude/agents|skills|commands|memory`, `package.json`, `README.md`, `CLAUDE.md` y `AGENTS.md`.

## Pide confirmación

`git push|pull|merge|rebase|reset|stash|clean`, `rm -r`, `npm uninstall`, otros `npm install <paquete>` y `npx`, `openspec init|update`, cerrar issues, crear o fusionar PRs, `gh api`, `kill`. Todo lo que no está en ninguna lista también pregunta.

## Está prohibido

- `sudo`, `ssh`, `scp`, `nc`, `wget` y `eval`.
- Forzar el push, publicar en npm, instalar paquetes globales.
- Borrar issues o repos, tocar secretos de GitHub, leer tokens.
- Leer `.env*`, claves (`*.pem`, `*.key`), `~/.ssh`, `~/.aws`, `~/.npmrc` y la configuración de `gh`. Tampoco `printenv` ni nada que mencione `ANTHROPIC_API_KEY`.
- Modificar la propia línea base: `.claude/settings.json`, `.claude/settings.local.json`, `.claude/hooks/**`, `.github/workflows/**` y `.git/**`.
- El modo *bypass permissions* está desactivado.

## Ajustes personales

Van en `.claude/settings.local.json` (git-ignored). Las reglas `deny` del fichero común siempre ganan.

## Vuestra clave de API

Es personal y tiene un límite. **No la compartáis, no la peguéis en ningún fichero y no la commitéis.** Si se filtra, avisad a la organización de inmediato.

## Bonus

Aplicar seguridad **a vuestro propio sistema de agentes** (qué puede hacer cada agente, qué herramientas tiene y qué hooks lo limitan) puntúa. El equipo que ganó en la edición anterior lo hizo.
