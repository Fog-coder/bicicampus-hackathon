---
description: Ejecuta el ciclo completo (historias → entrega) para una épica
argument-hint: <id de la épica: E1, E2…>
---

Vas a orquestar el ciclo completo de la épica $ARGUMENTS siguiendo el workflow SDD del proyecto.
No implementes nada tú: delega en los subagentes y pásales RUTAS de fichero, nunca el contenido.

1. Descarga la épica con WebFetch (la URL está en `.claude/hints/epicas.md`) y guárdala ÍNTEGRA,
   sin resumir, en `docs/epicas/$ARGUMENTS.md`.

2. Usa el subagente `story_creator` con la ruta `docs/epicas/$ARGUMENTS.md`.
   Deja su borrador en `docs/trabajo/historias-$ARGUMENTS.md`.

3. 🚦 PUERTA HUMANA 1 — historias
   Muestra el contenido de `docs/trabajo/historias-$ARGUMENTS.md` y PARA.
   No sigas hasta que una persona escriba "APROBADO".
   Si pide cambios, vuelve al paso 2 (máximo 2 vueltas; si se supera, PARA y pide ayuda).

4. Usa el subagente `story_publisher` con la ruta `docs/trabajo/historias-$ARGUMENTS.md`
   para crear los issues de las historias aprobadas en GitHub.

5. Para cada historia aprobada, en este orden:

   a. Usa el subagente `spec_author` con la ruta de la historia.
   Deja la spec en `docs/specs/$ARGUMENTS-<id-historia>.md`.

   b. 🚦 PUERTA HUMANA 2 — spec
   Muestra `docs/specs/$ARGUMENTS-<id-historia>.md` y PARA.
   No sigas hasta que una persona escriba "APROBADO".
   Si pide cambios, vuelve a (a) (máximo 2 vueltas; si se supera, PARA y pide ayuda).

   c. Usa el subagente `test_writer` con la ruta de la spec aprobada.
   Deja los tests en `docs/trabajo/tests-$ARGUMENTS-<id-historia>.md`.

   d. Usa el subagente `code_writer` con las rutas de la spec y los tests.
   Deja el diff/resultado en `docs/trabajo/impl-$ARGUMENTS-<id-historia>.md`.

   e. Usa el subagente `reviewer` con las rutas de spec, tests e implementación.
   El veredicto debe ser APROBADO o RECHAZADO con hallazgos.

   f. Si el veredicto es RECHAZADO, vuelve a (d) pasando los hallazgos del `reviewer`.
   Máximo 2 vueltas; si se supera, PARA y pide ayuda a una persona.
   Si el `reviewer` detecta un problema en la spec (no en el código), vuelve a (a).

6. Cuando el veredicto sea APROBADO:
   - Archiva la spec en `docs/specs/aprobadas/$ARGUMENTS-<id-historia>.md`.
   - Registra en `.claude/memory/decisiones.md` lo aprendido: decisiones de diseño,
     patrones usados y problemas encontrados.

Al terminar, resume en 5 líneas: historias cerradas, vueltas de corrección usadas
en cada puerta y qué quedó pendiente o escalado a una persona.
