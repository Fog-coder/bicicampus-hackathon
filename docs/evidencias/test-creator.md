# test-creator: decisiones de diseño

Agente: `.claude/agents/test-creator.md` · Skill: `.claude/skills/write-tests/SKILL.md` · Responsable: Andrea.

## Ficha

| Campo | Valor |
|---|---|
| Misión | Un test Vitest por criterio de aceptación (escenario Gherkin) de la spec OpenSpec aprobada |
| Modelo | Sonnet |
| Herramientas | Read, Grep, Glob, Write, Edit (sin Bash) |
| Entrada | Rutas: spec aprobada y `design.md`; en CR, tests existentes y `CRn`; en corrección, hallazgos en `docs/trabajo/revisiones/` |
| Salida | `apps/api/test/<épica>-us-<n>.test.ts` y un mensaje fijo `TESTS CREADOS` (con `MODIFICADOS` y `OBSOLETOS` en CR) o `BLOQUEADO` |
| Puerta humana | Ninguna propia; trabaja tras la aprobación de la spec (puerta 2) |

## Decisiones y motivos

| # | Decisión | Motivo |
|---|---|---|
| 1 | Feedback del code-reviewer por fichero en `docs/trabajo/revisiones/`, un hallazgo por línea con su `CA<m>`; `/ciclo` pasa la ruta, no el contenido | Los subagentes no se hablan entre sí; el orquestador media. Rutas en vez de contenido ahorran contexto y dejan trazabilidad en git |
| 2 | Corrige solo los `CA<m>` citados; si un hallazgo contradice la spec, responde `BLOQUEADO` | No rompe lo que ya estaba bien; la spec es la fuente de verdad |
| 3 | Modelo Sonnet | Los tests son el oráculo de `code-writer` (Haiku): un test flojo sale más caro que el ahorro. Opus no hace falta |
| 4 | Sin `Bash` | No puede hacer push ni curl. Ejecutar los tests es trabajo del code-reviewer, independiente |
| 5 | Tests en `apps/api/test/<épica>-us-<n>.test.ts`, un fichero por historia | Dentro del workspace `apps/api` (Vitest lo encuentra) y separados del código |
| 6 | Nivel del test según el criterio: Supertest si describe una petición HTTP o un `code`; función pura de `domain/` si es regla de negocio. Web fuera | Los criterios dicen qué se observa; la web no entra hasta que una spec lo pida |
| 7 | Scaffolding en una rama aparte, por una persona, antes del primer ciclo; sin él, `BLOQUEADO: scaffolding ausente` | Sin `package.json` y Vitest nadie puede ejecutar los tests; evita conflictos en `package.json` |
| 8 | Nunca inventa nombres. Si falta un nombre, un dato o un `THEN` verificable: `BLOQUEADO` y vuelta a spec-creator | Esto es SDD: la spec manda. La puerta humana 2 debería evitarlo; `BLOQUEADO` es la red de seguridad |
| 9 | Con un solo `BLOQUEADO`, no escribe ningún fichero | La spec puede cambiar y volver a la puerta 2; un fichero parcial podría darse por bueno |
| 10 | Contexto: spec, `design.md` y `stack-y-estandares.md`. No lee épicas, issues, otras specs ni código | La épica permitiría rellenar huecos de la spec (inventar) y cuesta tokens en cada vuelta. Los datos concretos y códigos de error deben venir en la spec |
| 11 | Salida fija: `ESTADO`, `FICHERO`, lista `CA → test`, `MODIFICADOS` en CR/corrección y `OBSOLETOS` en CR | `/ciclo` lo lee sin interpretar; el code-reviewer empareja criterio y test por id |
| 12 | Skill `write-tests` con la receta (nombres, Gherkin → arrange/act/assert, nivel, reloj, `{code,message}`, checklist) | El prompt del agente queda corto y el code-reviewer puede usar la misma receta como referencia |
| 13 | En modo CR la spec es el delta (`ADDED`/`MODIFIED`/`REMOVED`) y el agente informa de `OBSOLETOS` | El CR pregunta «qué tests dejan de ser válidos»: la respuesta debe quedar en la salida del agente y pasar a `cambios-requisitos.md` |
| 14 | El id `CA<m>` es el del título del escenario, no el orden de aparición | En un delta `MODIFIED` el orden cambia y los ids deben seguir siendo estables |

## Guardrails

| Tipo | Regla |
|---|---|
| Técnico | Sin `Bash`: sin push, sin curl, sin ejecutar nada. Sin `Agent`: no lanza subagentes |
| Procedimental | Escribe solo en `apps/api/test/` (tiene `Write` y `Edit`; `settings.json` no se puede tocar) |
| Procedimental | Un `it` por `CA<m>`; sin `skip`, `todo`, `expect(true)` ni mocks que hagan pasar el test sin código |
| Procedimental | Reloj inyectado (`now: Date`), importes en céntimos |
| Procedimental | Máximo 2 reintentos de reescritura; después, para y explica |

Los guardrails procedimentales los compensa el **code-reviewer** (revisor independiente): empareja cada criterio con su test, comprueba que los tests fallan antes de que exista código y revisa el `git diff`, de modo que cualquier escritura fuera de `apps/api/test/` queda a la vista. El test-creator nunca aprueba su propio trabajo.


## Pendiente de concretar con el equipo

- `ciclo.md`: pasar la ruta del fichero de hallazgos al test-creator y tratar su veredicto `BLOQUEADO` como "spec incorrecta o ambigua" (vuelta a spec-creator).
- spec-creator: incluir en la spec los nombres (endpoints, funciones, `code` de error) y datos concretos copiados de la épica.
- Scaffolding de `apps/api` (rama `chore/scaffolding`), antes del primer `/ciclo`.
- Comprobar si el frontmatter `skills:` carga la skill al arrancar el agente (hoy el agente la lee como primer paso) y si un hook en el frontmatter permitiría convertir en técnica la restricción de carpeta.
- Probar el agente con una historia real y anotar el coste con `node .claude/hooks/budget.js report`.
