# Lecciones del sistema de agentes

Fallos del propio sistema (agentes, skills, herramientas), no de la app. Formato: `- AAAA-MM-DD · <qué falló> → <cómo se corrigió> (<enlace>)`

- 2026-12-02 · `npm run dev --workspaces` lanzaba API y web en serie y la web nunca arrancaba → `concurrently` (PR #21)
- 2026-12-02 · Los contratos entre agentes no cuadraban: specs en `docs/specs/` frente a OpenSpec, nadie hacía commit, nada se archivaba y no había forma de fijar el reloj en los tests → revisión cruzada de `ciclo.md`, agentes y skills antes del primer ciclo (PR #23)
- 2026-12-02 · story-publisher extrajo los criterios con un awk roto y publicó #24–#27 sin CA, sin detenerse → la skill `open-issue` copia el texto sin awk/sed, para ante cualquier error y comprueba cada issue con `gh issue view` (rama `fix/publicar-historias`)
- 2026-12-02 · El CI falló por `ECONNRESET` al compilar `better-sqlite3` desde el código fuente → fallo de red: se relanza el job, no se toca el código
- 2026-12-02 · `npm ci` en local falló con `EPERM` porque un servidor de desarrollo tenía bloqueado `esbuild.exe` → parar `npm run dev` antes de reinstalar
