---
name: write-tests
description: Receta para convertir los escenarios Gherkin (criterios de aceptación CA) de una spec OpenSpec aprobada en tests Vitest, un test por criterio. Úsalo al escribir o corregir los tests de una historia, o al revisar si un test refleja su criterio. No define nombres ni comportamiento: eso lo dice la spec.
---

# Escribir tests desde los criterios de la spec

La spec aprobada es la única fuente de verdad. Cada escenario `#### Scenario:` es un criterio. Su id es el que lleva literalmente en el título (`[US-<n>] CA<m> …`), nunca un número por orden de aparición: en un delta `MODIFIED` el orden cambia. Cada `CA<m>` produce exactamente un `it`.

## Fichero

- Ruta: `apps/api/test/<épica>-us-<n>.test.ts` (ejemplo: `e2-us-7.test.ts`), uno por historia.
- Un `describe('[US-<n>] <título de la historia>')` y dentro un `it('[US-<n>] CA<m> <texto>')` por criterio.
- Modo corrección: edita solo los `CA<m>` afectados y conserva los demás.
- Modo CR (la spec es un delta): `ADDED` → `it` nuevo; `MODIFIED` → reescribe el `it` del mismo `CA<m>`; `REMOVED` → borra el `it` y repórtalo como obsoleto. Un test existente que contradice un escenario del delta también es obsoleto.

## Nombres

Usa literalmente los de la spec: endpoints, funciones, campos y códigos de error. Falta un nombre, un dato concreto o un `THEN` verificable → para y devuelve `BLOQUEADO: CA<m> <qué falta>`. Si hay un solo `BLOQUEADO`, no escribas ningún fichero.

## De escenario a test

| Gherkin | Test |
|---|---|
| `GIVEN` | preparación (datos concretos de la spec) |
| `WHEN` | una sola acción |
| `THEN` | `expect` sobre el valor exacto, uno o más por cada `THEN`/`AND` |

Pon un comentario de una línea (`// GIVEN`, `// WHEN`, `// THEN`) en cada bloque.

## Nivel del test

- El criterio describe una petición HTTP o un código de error → Supertest contra la API; comprueba el estado HTTP y `{ code, message }` con el `code` tal cual está en la spec.
- El criterio describe una regla de negocio (tiempo, importes, estados) → función pura de `apps/api/src/domain/`.

## Reloj e importes

- Pasa `now: Date` fijo como parámetro; el test controla el tiempo, con horas en `Europe/Madrid`.
- Importes en céntimos enteros.

## Hecho cuando

- Cada `CA<m>` de la spec tiene un único `it` con su id en el nombre.
- Cada `THEN` tiene un `expect` sobre un valor concreto.
- Todo `it` ejecuta código real del proyecto, sin `skip`, `todo` ni mocks que lo hagan pasar sin implementación.
- Los ficheros nuevos están solo en `apps/api/test/`.
