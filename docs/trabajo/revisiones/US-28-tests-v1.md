VEREDICTO: TESTS OK
Historia: US-28 · Spec: openspec/changes/us-28-sin-cobro-averia-titular/specs/tarifa-prestamo/spec.md · Vuelta: 1

## Hallazgos
Ninguno.

## Verificación
- Emparejamiento CA ↔ test (id en el nombre): CA1, CA1b, CA2, CA2b, CA2c, CA3, CA4, CA5 tienen cada uno un `it('[US-28] CAx …')` en `apps/api/test/e4-us-28.test.ts`. Ningún CA sin test ni test sin CA.
- Ejecución sin código (`npx vitest run apps/api/test/e4-us-28.test.ts`): 8 de 8 fallan. El fichero carga (vitest no rompe la importación de `titularReportoGrave`, que llega como `undefined`); no hizo falta stub.
  - CA1b: `TypeError: titularReportoGrave is not a function`, motivo correcto.
  - CA1: falla en el control de 46 min (`importeCent` 100, esperado 0). Los 12 min dan 0 también sin regla (bici ≤ 30 min), como prevé el design, decisión 9.
  - CA2: `importeCent` 100, esperado 0.
  - CA2b: la variante (a) da 100 (correcto); la (b) da 100, esperado 0.
  - CA2c: `importeCent` 100, esperado 0 (zona Z-01, PLUS, 10 min).
  - CA3: `importeCent` 600 (tope), esperado 0; `excedido` ya es true.
  - CA4 y CA5: la parte principal (100) pasa sin código; falla solo en el control (100, esperado 0). Aceptable: el fichero entero falla por la regla que falta y el control prueba la regla.
- Cifras del design comprobadas a mano: 08:10Z→08:22Z = 12 min; →08:56Z = 46 min (50·ceil(16/15) = 100); →12:30Z = 260 min (50·ceil(230/15) = 800, tope 600); 08:04Z→08:50Z = 46 min; 08:40Z→08:50Z = 10 min (patinete 200, PLUS 100).
- Relojes: `09:10+01:00` para el desbloqueo y la incidencia (mismo instante, CA1 y CA2 cumplen `creada_en >= inicio`); `09:22`, `09:56`, `13:30`, `08:50Z` según el design.
- Filas PRE-T1 y INC-T1: columnas y valores coinciden con la tabla del design (`prestamo` EN_CURSO, `excedido` 0, importes NULL; `incidencia` con `INC-T1`, FRENOS/GRAVE/descripción de la spec; `vehiculo` EN_USO con `estacion_id` NULL). Las columnas existen en `apps/api/src/schema.sql`.
- Datos semilla: B-001, B-002, B-006 y B-007 son bicis (ST-01); P-001 patinete (ST-01); ST-05 activa; u1 sin bono, u2 con `BON-01` PLUS; Z-01 LIBRE; INC-01 sobre B-060. Todo coincide con `apps/api/src/seed.ts` y con el design.
- Reglas de US-26/US-27 que usan los escenarios: LUCES y FRENOS son válidos en bicis (solo BATERIA está restringida a patinetes); reportar sobre un vehículo `EN_USO` responde 201 (R5 de US-27). Los escenarios no chocan con R3 ni R4 de US-26.
- Scope: `git status --porcelain` solo muestra `apps/api/test/e4-us-28.test.ts` y `openspec/changes/us-28-sin-cobro-averia-titular/` (no rastreados). `git diff --name-only main...HEAD` está vacío. No hay tests existentes modificados ni paquetes instalados.
- Coherencia spec ↔ design: sin discrepancias. Firma de `titularReportoGrave` igual en ambos (`{ usuarioId, vehiculoId, inicio }`, `creadaEn` como `Date`, sin `estado`). Ambos dicen que la regla va la última y sustituye el importe por 0, sin tocar `bonoAplicado`, `minutos` ni `excedido`.
- Decisiones de `.claude/memory/decisiones.md` relevantes: la de los tests que pasan sin código (US-14) no aplica porque aquí todos fallan; la de la app con `createApp(db, now)` y `openDb(':memory:')` se cumple.
- Sin interfaz de usuario en esta historia: no aplica `afterEach(cleanup)`, `fetch` mockeado ni consultas por rol.

## Nota para la fase de código
- El código debe crear `apps/api/src/domain/incidencias.ts` → `titularReportoGrave` exportada (ya existe el fichero; falta la función). La ruta debe leer `incidencia` por `vehiculo_id` con `usuario_id`, `gravedad` y `creada_en`, y poner `importeCent` y `recargoCent` a 0 cuando la regla se cumpla.
