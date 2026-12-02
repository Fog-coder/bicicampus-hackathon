# Lecciones del sistema de agentes

Fallos del propio sistema (agentes, skills, herramientas), no de la app. Formato: `- AAAA-MM-DD · <qué falló> → <cómo se corrigió> (<enlace>)`

- 2026-12-02 · `npm run dev --workspaces` lanzaba API y web en serie y la web nunca arrancaba → `concurrently` (PR #21)
- 2026-12-02 · Los contratos entre agentes no cuadraban: specs en `docs/specs/` frente a OpenSpec, nadie hacía commit, nada se archivaba y no había forma de fijar el reloj en los tests → revisión cruzada de `ciclo.md`, agentes y skills antes del primer ciclo (PR #23)
- 2026-12-02 · story-publisher extrajo los criterios con un awk roto y publicó #24–#27 sin CA, sin detenerse → la skill `open-issue` copia el texto sin awk/sed, para ante cualquier error y comprueba cada issue con `gh issue view` (rama `fix/publicar-historias`)
- 2026-12-02 · El CI falló por `ECONNRESET` al compilar `better-sqlite3` desde el código fuente → fallo de red: se relanza el job, no se toca el código
- 2026-12-02 · `npm ci` en local falló con `EPERM` porque un servidor de desarrollo tenía bloqueado `esbuild.exe` → parar `npm run dev` antes de reinstalar
- 2026-12-02 · US-1: test-creator bloqueó CA4–CA7 porque la spec no fijaba la función de dominio ni los campos; se reaprobó la spec (1 vuelta de spec, 0 de tests, 0 de código, ~1,6 $) → una spec debe nombrar en cada escenario el endpoint o la función, los campos y los códigos que el test va a comprobar (PR #29)
- 2026-12-02 · US-2: code-reviewer marcó la spec como ambigua: un CA esperaba un 404 que Express ya da sin código, y un Requirement fijaba campos que ningún CA comprobaba → autorrevisión de 6 puntos en `spec-creator` y la puerta 2 no acepta preguntas abiertas sin decidir
- 2026-12-02 · Los agentes pedían permiso constantemente: encadenaban comandos con `cd`/`&&`/`|`, leían con `cat`/`grep`/`sed` y escribían con heredocs, nada de eso permitido en `settings.json` → regla «Uso de Bash» en los agentes (Read/Grep/Write, un comando por llamada, lista cerrada); cuerpos de issue y PR con Write; el change de OpenSpec se crea con Write en vez de `openspec new`
- 2026-12-02 · US-4: code-reviewer aprobó pero `npm ci` falló con `EPERM` en `better-sqlite3` (un `node` en marcha lo tenía bloqueado) y dejó `node_modules` roto → la PR la abrió una persona tras `npm install`; antes de `/ciclo`, parar `npm run dev` y servidores de prueba
