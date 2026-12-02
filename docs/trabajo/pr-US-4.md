Closes #27

## Spec

`openspec/specs/busqueda-vehiculos/spec.md`, modificada por el change archivado `openspec/changes/archive/2026-12-02-us-4-bateria-baja/` (design en la misma carpeta). Delta: MODIFIED «Listar vehículos de estaciones activas» (la forma del vehículo añade `reservable` y `marca`) y ADDED «Reservabilidad y marca de batería baja».

## Trazabilidad CA → test

| CA | Test (`apps/api/test/e1-us-4.test.ts`) |
|---|---|
| CA1 patinete con batería baja | `[US-4] CA1 patinete con batería baja` |
| CA2 batería en el límite | `[US-4] CA2 batería en el límite` |
| CA3 se muestra aunque no sea reservable | `[US-4] CA3 el patinete con batería baja se muestra aunque no sea reservable` |

## Revisión

- Tests (`docs/trabajo/revisiones/US-4-tests-v1.md`): TESTS OK.
- Código (`docs/trabajo/revisiones/US-4-code-v1.md`): APPROVED.
- Sin CI (rama base `e1-estaciones-flota`): en local `npm install`, `npm run build` y `npm test` en verde, 27 tests de la API (US-1 a US-4) y 1 de la web.

## Decisiones de la puerta 2

- `reservable` viene literal de E1 R6; `marca: "batería baja" | null` es elección nuestra.
- Bicis: `reservable = true`, `marca = null`. El estado (AVERIADO, RESERVADO, EN_USO) queda fuera: E2 ampliará `reservable` con `modify-spec`.
- La ficha de estación (`GET /api/estaciones/:id`) no cambia en esta historia.

Nota: code-reviewer aprobó pero no pudo abrir la PR porque `npm ci` falló con `EPERM` (un proceso tenía bloqueado `better-sqlite3`). La PR la abrió una persona tras reinstalar y repetir build y tests.
