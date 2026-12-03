VEREDICTO: TESTS DO NOT MATCH SPEC
Historia: US-6 · Spec: openspec/changes/us-6-reservar-vehiculo/specs/reserva-vehiculo/spec.md · Vuelta: 1
## Hallazgos
- CA2–CA15 (casos 409) · apps/api/test/e2-us-6.test.ts:79-80, 89-90, 109-110, 120-121, 131-134, 144-145, 155-156, 165-166, 196-197, 209-210, 219-220 · Las aserciones de error comprueban `status` y `code`, pero no el `message`. La spec (Convenciones, "Crear la reserva") exige que todo error de negocio responda 409 con `{ code, message }` y `message` no vacío → añadir en cada caso 409 `expect(typeof res.body.message).toBe('string')` y `expect(res.body.message.length).toBeGreaterThan(0)`.

## Comprobaciones realizadas (sin hallazgo)
- Emparejamiento: los 15 CA tienen test con su id en el nombre (CA1 … CA15), con los mismos títulos que la spec. CA1 a CA15 cubren todos sus escenarios GIVEN/WHEN/THEN.
- Endpoint y firmas: `POST /api/vehiculos/:id/reservar`, cabecera `X-Usuario-Id`, `createApp(db, () => Date)`, `openDb(':memory:')`, `seed(db)`, `dentroDeHorario`, `calcularExpiracion`, `validarReserva` y `estaBloqueado` coinciden con design.md. Los imports de `domain/reservas.js` y `domain/usuarios.js` son los de la sección "Funciones puras".
- Datos de partida frente a `apps/api/src/seed.ts` (E1): P-002 DISPONIBLE batería 96; P-017 batería 20 y P-018 batería 19 (BATERIA_FIJA); B-001 bici sin batería; B-002 y B-003 DISPONIBLE; B-060 AVERIADO (60 bicis en total); ST-01 y ST-02 existen; B-020, B-021 existen. Coinciden.
- Filas extra (RES, PRE, BLOQ): los SQL y los valores (ids RES-T1, PRE-T1, PRE-X1, PRE-X2; fechas UTC; vehículos B-020/B-021) coinciden con design.md. Las fechas de exceso (25-nov y 30-nov a las 10:00 Madrid) cumplen la regla de E3 R5 (30 días y 7 días).
- Relojes: 09:10, 22:05, 06:59, 07:00 y 22:00 en `+01:00` equivalen a los instantes de design.md (21:05Z, 05:59Z, 06:00Z, 21:00Z).
- Orden de validación: CA13 (R1 antes que R2 y R4) y CA14 (R2 antes que R3, R4 y R5, con las tres condiciones presentes) prueban el orden.
- Unit tests: `validarReserva` cubre el orden R1..R5 con cinco casos, y `dentroDeHorario`, `calcularExpiracion` y `estaBloqueado` tienen sus valores de design.md.
- Ejecución sin código: `npx vitest run apps/api/test/e2-us-6.test.ts` falla en la colección con `Cannot find module '../src/domain/reservas.js'` (0 tests ejecutados). Es un fallo sin código, como se espera.
- Alcance: `git diff --name-only main...HEAD` no devuelve nada (sin commits propios). `git status --porcelain` muestra solo `apps/api/test/`, `docs/trabajo/` y `openspec/` como cambios del test-creator. `.vitest/` aparece por la ejecución de este informe (reporter JSON), no por el test-creator; conviene borrarla o añadirla a `.gitignore` antes de commitear.
- Nota de spec (no es hallazgo): E2 dice "de 07:00 a 22:00"; la spec fija [07:00, 22:00) y lo documenta, así que la decisión es explícita. El DEV debería ratificarla al aprobar.
- Dependencias: supertest está en `apps/api/package.json`; no se han añadido paquetes.
