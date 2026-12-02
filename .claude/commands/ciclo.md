---
description: Ejecuta el ciclo completo (historias → PR) para una épica o un cambio de requisitos
argument-hint: <id: E1, E2… o CR1, CR2>
---

Vas a orquestar el ciclo completo de $ARGUMENTS siguiendo el workflow SDD del proyecto.
El mapa del sistema está en `docs/evidencias/sistema-agentes.md`: este comando lo implementa.
No implementes nada tú: delega en los subagentes y pásales RUTAS de fichero, nunca el contenido.

Cada bucle de corrección tiene un máximo de 2 vueltas. Si se supera, PARA y pide ayuda a una persona.

**Modo CR:** si $ARGUMENTS empieza por `CR`, es un cambio de requisitos. Sigue los mismos pasos
con las indicaciones marcadas como *(modo CR)*. Un CR no sustituye a las épicas ni se aplica
parcheando código: primero cambia la spec y después el código.

## 0. Entrada

Trabaja desde `docs/epicas/$ARGUMENTS.md`. Si no existe, descárgalo con WebFetch (la URL está en
`.claude/hints/epicas.md`) y guárdalo ÍNTEGRO, sin resumir. No edites nunca las épicas.

*(modo CR)* Ejecuta `node .claude/hooks/budget.js report` y apunta el total como coste inicial.

## 1. Historias

1. Usa el subagente `story-creator` (Sonnet, skill `redact-gherkin`) con la ruta `docs/epicas/$ARGUMENTS.md`.
   Deja las historias con sus criterios Gherkin en `docs/trabajo/historias-$ARGUMENTS.md`.

   *(modo CR)* Pásale además las rutas de las épicas afectadas (`docs/epicas/E*.md`), de las historias
   existentes (`docs/trabajo/historias-E*.md`) y de las specs (`docs/specs/`). Cada historia del borrador
   debe ir marcada como **nueva** o **modifica US-<n>** (con el issue y la spec que cambia).

2. 🚦 PUERTA HUMANA 1 — historias
   Muestra `docs/trabajo/historias-$ARGUMENTS.md` y PARA.
   No sigas hasta que una persona escriba "APROBADO".
   Si no lo aprueba, vuelve a (1) con sus comentarios.

3. Usa el subagente `story-publisher` (Haiku, skill `open-issue`) con la ruta
   `docs/trabajo/historias-$ARGUMENTS.md` para crear un issue por historia aprobada.
   Debe devolver el número de issue de cada historia.

   *(modo CR)* Las historias **nuevas** crean issue. Las que **modifican US-<n>** no crean otro:
   se comenta el issue existente con el cambio y `Afectada por $ARGUMENTS`, y se reutiliza su número.

## 2. Por cada historia (issue), en orden

1. Usa el subagente `spec-creator` (Sonnet) con el número del issue.
   Deja la spec en `docs/specs/<épica>-<id-historia>.md`.
   - Historia nueva → skill `create-spec`.
   - *(modo CR)* Historia que modifica US-<n> → skill `modify-spec` sobre la spec existente
     (no crees otra), indicando qué cambia y por qué CR.

2. 🚦 PUERTA HUMANA 2 — spec
   Muestra la spec y PARA.
   No sigas hasta que una persona escriba "APROBADO".
   Si no lo aprueba, vuelve a (1) con sus comentarios.

3. Crea la rama de la historia desde `main`: `git checkout -b us-<n>-<slug>`
   *(modo CR: `$ARGUMENTS-us-<n>-<slug>`, en minúsculas)*.

4. Usa el subagente `test-creator` (Sonnet) con la ruta de la spec aprobada.
   Escribe los ficheros de test (un test por criterio, `[US-<n>] CA<m>` en el nombre) y devuelve sus rutas.
   *(modo CR)* Ajusta los tests de los criterios que cambian y añade los nuevos; no borres tests de
   criterios que siguen vigentes.

5. Usa el subagente `code-writer` (Haiku) con las rutas de la spec y de los tests.
   Escribe el código hasta que esos tests pasen y devuelve las rutas de los ficheros que tocó.

6. Usa el subagente `code-reviewer` (Sonnet, skill `open-pr`) con las rutas de la spec, los tests y el código.
   Su veredicto es uno de estos tres:
   - **APPROVED** → abre la PR a `main` con `Closes #<issue>` y devuelve su URL.
   - **Reject code** → vuelve a (5) pasando los hallazgos.
   - **El código no cumple la spec** (el fallo está en la spec) → vuelve a (1) pasando los hallazgos.

## 3. Final

No fusiones nunca la PR: la fusiona una persona con el CI en verde.

Resume en 5 líneas: historias cerradas, PR abiertas, vueltas de corrección usadas en cada bucle
y qué quedó pendiente o escalado a una persona.

*(modo CR)* Vuelve a ejecutar `node .claude/hooks/budget.js report` y añade a
`docs/evidencias/cambios-requisitos.md` una sección `## $ARGUMENTS` con:
- historias nuevas y modificadas (con sus issues),
- specs modificadas y PR abiertas,
- tests que cambiaron,
- vueltas de corrección por bucle,
- coste del CR (total final − coste inicial; es el de esta máquina).
