---
description: Ejecuta el ciclo completo (historias → PR) para una épica
argument-hint: <id de la épica: E1, E2…>
---

Vas a orquestar el ciclo completo de la épica $ARGUMENTS siguiendo el workflow SDD del proyecto.
El mapa del sistema está en `docs/evidencias/sistema-agentes.md`: este comando lo implementa.
No implementes nada tú: delega en los subagentes y pásales RUTAS de fichero, nunca el contenido.

Cada bucle de corrección tiene un máximo de 2 vueltas. Si se supera, PARA y pide ayuda a una persona.

## 0. Épica

Trabaja desde `docs/epicas/$ARGUMENTS.md`. Si no existe, descárgala con WebFetch (la URL está en
`.claude/hints/epicas.md`) y guárdala ÍNTEGRA, sin resumir. No la edites nunca.

## 1. Historias

1. Usa el subagente `story-creator` (Sonnet, skill `redact-gherkin`) con la ruta `docs/epicas/$ARGUMENTS.md`.
   Deja las historias con sus criterios Gherkin en `docs/trabajo/historias-$ARGUMENTS.md`.

2. 🚦 PUERTA HUMANA 1 — historias
   Muestra `docs/trabajo/historias-$ARGUMENTS.md` y PARA.
   No sigas hasta que una persona escriba "APROBADO".
   Si no lo aprueba, vuelve a (1) con sus comentarios.

3. Usa el subagente `story-publisher` (Haiku, skill `open-issue`) con la ruta
   `docs/trabajo/historias-$ARGUMENTS.md` para crear un issue por historia aprobada.
   Debe devolver el número de issue de cada historia.

## 2. Por cada historia (issue), en orden

1. Usa el subagente `spec-creator` (Sonnet, skills `create-spec` y `modify-spec`) con el número del issue.
   Deja la spec en `docs/specs/$ARGUMENTS-<id-historia>.md`.

2. 🚦 PUERTA HUMANA 2 — spec
   Muestra `docs/specs/$ARGUMENTS-<id-historia>.md` y PARA.
   No sigas hasta que una persona escriba "APROBADO".
   Si no lo aprueba, vuelve a (1) con sus comentarios.

3. Crea la rama de la historia desde `main`: `git checkout -b us-<n>-<slug>`.

4. Usa el subagente `test-creator` (Sonnet) con la ruta de la spec aprobada.
   Escribe los ficheros de test (un test por criterio, `[US-<n>] CA<m>` en el nombre) y devuelve sus rutas.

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
