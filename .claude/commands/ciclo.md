---
description: Ejecuta el ciclo completo (historias → PR) para una épica o un cambio de requisitos
argument-hint: <id: E1, E2… o CR1, CR2> [#issue|#i1,#i2 opcional]
---

Vas a orquestar el ciclo completo de `$ARGUMENTS` siguiendo el workflow SDD del proyecto. `<ID>` es el primer token de `$ARGUMENTS` (`E1`, `E2`…, `CR1`, `CR2`); opcionalmente puede ir seguido de uno o varios issues concretos (`#44` o `#46,#47`).
El mapa del sistema está en `docs/evidencias/sistema-agentes.md`: este comando lo implementa.
No implementes nada tú: delega en los subagentes y pásales RUTAS de fichero, nunca el contenido.

**Rama base**, la primera que exista en el remoto (`git fetch` y después `git branch -r`):
1. La rama de la épica o del CR: empieza por `<ID>` en minúsculas y un guion (`e1-…`, `cr1-…`). Las historias
   se fusionan en ella y la épica entera pasa a `develop` o `main` al terminar.
2. `develop`.
3. `main`.
Pásale siempre la rama base a code-reviewer en (5) y (7): la necesita para comprobar el alcance y para `open-pr`.
`develop` solo existe mientras GitHub Actions no funciona: integra el trabajo hasta que se pueda pasar a `main` con el CI.

**API y UI:** `/ciclo` soporta historias de API (tests en `apps/api/test/`, skill `implement-api`) y de UI
(tests Vitest + `@testing-library/react` en `apps/web/src/test/`, skill `implement-web`), compatibles con `npm test`
y el CI. Una historia puede tener ambas capas. La UI no se testea con Playwright dentro del ciclo.

Cada bucle de corrección tiene un máximo de 2 vueltas. Si se supera, PARA y pide ayuda a una persona.

**Modo CR:** si `<ID>` empieza por `CR`, es un cambio de requisitos. Sigue los mismos pasos
con las indicaciones marcadas como *(modo CR)*. Un CR no sustituye a las épicas ni se aplica
parcheando código: primero cambia la spec y después el código.

## 0. Entrada

Trabaja desde `docs/epicas/<ID>.md`. Si no existe, descárgalo con WebFetch (la URL está en
`.claude/hints/epicas.md`) y guárdalo ÍNTEGRO, sin resumir. No edites nunca las épicas.

Ejecuta `node .claude/hooks/budget.js report` y apunta el `Total` como coste inicial del ciclo (en modo CR, también
es el coste inicial del CR). El contador es de toda la máquina: no lances otras sesiones de Claude mientras corre.

## 1. Historias

- **Si `$ARGUMENTS` incluye uno o más issues** (p. ej. `/ciclo E2 #44` o `/ciclo E2 #46,#47`), **sáltate la sección 1** y pasa directo a la sección 2 con esos issues (los separados por comas se trabajan agrupados en un único change de OpenSpec y se cierran con `Closes #i1`, `Closes #i2` en la PR).
- **Si solo se pasó `<ID>`** (p. ej. `/ciclo E2`), comprueba primero `gh issue list --label historia --state open` filtrando por los issues que pertenezcan a `<ID>` (`Parte de la épica <ID>`). Si ya existen issues abiertos de esa épica, **no** relances `story-creator` ni `story-publisher`: lista los issues abiertos pendientes y pasa directo a la sección 2 en orden.

1. Usa el subagente `story-creator` (Sonnet, skill `redact-gherkin`) con la ruta `docs/epicas/<ID>.md`.
   Deja las historias con sus criterios Gherkin en `docs/trabajo/historias-<ID>.md`.

   *(modo CR)* Pásale además las rutas de las épicas afectadas (`docs/epicas/E*.md`), de las historias
   existentes (`docs/trabajo/historias-E*.md`) y de las specs (`openspec/specs/`). Cada historia del borrador
   debe ir marcada como **nueva** o **modifica US-<n>** (con el issue y la spec que cambia).

2. 🚦 PUERTA HUMANA 1 — historias
   Muestra `docs/trabajo/historias-<ID>.md` y PARA.
   No sigas hasta que una persona escriba "APROBADO".
   Si no lo aprueba, vuelve a (1) con sus comentarios.

3. Usa el subagente `story-publisher` (Haiku, skill `open-issue`) con la ruta
   `docs/trabajo/historias-<ID>.md` para crear un issue por historia aprobada.
   Debe devolver el número de issue de cada historia.

   *(modo CR)* Las historias **nuevas** crean issue. Las que **modifican US-<n>** no crean otro:
   se comenta el issue existente con el cambio y `Afectada por <ID>`, y se reutiliza su número.

## 2. Por cada historia (issue), en orden

0. Ejecuta `node .claude/hooks/budget.js report` y apunta el `Total` como coste inicial de la historia.

1. Usa el subagente `spec-creator` (Sonnet) con el número del issue (si es un grupo `#i1,#i2`, pásale todos los números para un único change compartido manteniendo los `[US-<n>] CA<m>` por historia).
   Deja la spec y su `design.md` en un change de OpenSpec por historia: `openspec/changes/us-<n>-<slug>/specs/<capacidad>/spec.md`.
   Si la historia incluye UI, el `design.md` especifica también componentes, textos/labels, errores y los `fetch('/api/...')` con su JSON.
   Apunta la ruta del change, de la spec y del `design.md`: son las que pasas a los demás agentes.
   - Historia nueva → skill `create-spec`.
   - *(modo CR)* Historia que modifica US-<n> → skill `modify-spec` sobre la spec existente
     (no crees otra), indicando qué cambia y por qué CR.

2. 🚦 PUERTA HUMANA 2 — spec
   Muestra la spec y su `design.md` (los deja `spec-creator` en la misma pasada) y PARA.
   Si la spec tiene `## Preguntas abiertas` o la autorrevisión no da 6/6, enséñalo primero y pide que la
   persona lo decida; vuelve a (1) con sus respuestas antes de pedir la aprobación.
   No sigas hasta que una persona escriba "APROBADO".
   Si no lo aprueba, vuelve a (1) con sus comentarios.

3. Actualiza la rama base (`git fetch`) y crea la rama de la historia desde ella (si ya existe porque vienes de una vuelta atrás, cámbiate a ella):
   `git checkout -b us-<n>-<slug>` *(modo CR: `<ID>-us-<n>-<slug>`, en minúsculas)*.

4. Usa el subagente `test-creator` (Sonnet) con las rutas de la spec aprobada y de su `design.md`.
   Escribe los ficheros de test (un test por criterio, `[US-<n>] CA<m>` en el nombre) en `apps/api/test/` (API)
   y/o `apps/web/src/test/` (UI), y devuelve sus rutas.
   Si responde **BLOQUEADO** (a la spec le falta un nombre, un dato o un resultado comprobable), vuelve a (1)
   pasando los `CA<m>` bloqueados; cuenta como vuelta del bucle de spec.
   *(modo CR)* Ajusta los tests de los criterios que cambian y añade los nuevos; no borres tests de
   criterios que siguen vigentes. Pásale también las rutas de los tests existentes y de `docs/epicas/<ID>.md`.
   Los tests de criterios eliminados o invalidados los marca como obsoletos (`OBSOLETOS` en su respuesta)
   y los retira; anótalos para `docs/evidencias/cambios-requisitos.md`.

5. Usa el subagente `code-reviewer` (Haiku) solo con las rutas de la spec, de su `design.md` y de los tests: todavía no hay código.
   Empareja cada criterio de la spec con su test por el id `CA<m>` y comprueba que los tests fallan antes de
   que exista el código (un test que pasa sin código no prueba nada). Su veredicto es uno de estos tres:
   - **Tests OK** → sigue con (6).
   - **Los tests no reflejan la spec** (falta un criterio, un test espera otro valor, código de error o estado
     que la spec, o pasa sin código) → vuelve a (4) pasando la ruta del informe de revisión.
   - **Spec incorrecta o ambigua** → vuelve a (1) pasando la ruta del informe de revisión.

   Cuenta las vueltas por los ficheros `v<k>` de `docs/trabajo/revisiones/`: si llega a v3, PARA y pide ayuda a una persona.

6. Usa el subagente `code-writer` (Haiku) con las rutas de la spec, de su `design.md` y de los tests (carga `implement-api` o `implement-web` según la carpeta de los tests, o ambas).
   Escribe el código hasta que esos tests pasen, sin modificarlos, y devuelve las rutas de los ficheros que tocó.

7. Usa el subagente `code-reviewer` (Haiku, skill `open-pr`) con las rutas de la spec, de su `design.md`, los tests y el código.
   Los tests ya están validados contra la spec en (5), así que aquí se revisa el código.
   Su veredicto es uno de estos tres:
   - **APPROVED** → con la skill `open-pr` hace commit de la spec, los tests y el código, archiva el change
     de OpenSpec en la rama (así `openspec/specs/` se actualiza al fusionar), abre la PR contra la rama base con
     `Closes #<issue>` y devuelve su URL.
   - **Reject code** → vuelve a (6) pasando la ruta del informe de revisión.
   - **Spec incorrecta o ambigua** (al implementar aparece un caso que la spec no resuelve) → vuelve a (1)
     pasando la ruta del informe de revisión.

   Cuenta las vueltas por los ficheros `v<k>` de `docs/trabajo/revisiones/`: si llega a v3, PARA y pide ayuda a una persona.

## 3. Final

No fusiones nunca la PR: la fusiona una persona con el CI en verde.

Actualiza la memoria (`.claude/memory/`, ver su README: una línea por entrada, solo añadir, con fecha y enlace)
y súbela a la PR ya abierta: commit `docs(memoria): US-<n>` en la rama de la historia y `git push`
(pide confirmación). Así la memoria entra en la rama base con la propia historia:
- `decisiones.md`: cada decisión que una persona tomó en una puerta (comentarios de "no aprobado" que fijan
  alcance o diseño) y cada pregunta abierta de la spec que se resolvió.
- `glosario.md`: cada tabla, endpoint o capacidad de OpenSpec nueva que introdujo la spec aprobada.
- `lecciones.md`: cada vuelta de corrección (de los informes de `docs/trabajo/revisiones/`) que se debió a un
  fallo del sistema de agentes y no de la historia, y cada BLOQUEADO o error de herramienta.

En el mismo commit, añade la fila de la historia a `docs/evidencias/coste-por-epica.md` (formato en el propio fichero):
vuelve a ejecutar `budget.js report`; coste = `Total` ahora − coste inicial de la historia (paso 2.0). Las vueltas
salen de los informes `v<k>` y de las veces que una persona no aprobó la spec. Actualiza también el total de la épica.

**Siguiente historia (encadenado):** si quedan más issues pendientes en la lista de `<ID>` (cuando no se limitó la ejecución a un único issue), muestra la URL de la PR y **PARA** (**🚦 PUERTA HUMANA 3 — merge**). Cuando la persona responda `"FUSIONADA"`, ejecuta `git switch <rama base>` y `git pull`, y continúa desde el paso 2.0 con el siguiente issue pendiente.

Cuando no queden más issues pendientes para este ciclo, resume en 5 líneas: historias cerradas, PR abiertas, vueltas de corrección usadas en cada bucle
(cuéntalas con los informes de `docs/trabajo/revisiones/`) y qué quedó pendiente o escalado a una persona.

*(modo CR)* Vuelve a ejecutar `node .claude/hooks/budget.js report` y añade a
`docs/evidencias/cambios-requisitos.md` una sección `## <ID>` con:
- historias nuevas y modificadas (con sus issues),
- specs modificadas y PR abiertas,
- tests que cambiaron,
- vueltas de corrección por bucle,
- coste del CR (total final − coste inicial; es el de esta máquina).
