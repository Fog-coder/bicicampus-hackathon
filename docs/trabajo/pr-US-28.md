Closes #77

## Historia
[US-28] Sin cobro si el titular reporta una avería grave durante el préstamo (regla R7 de E4). Épica: `docs/epicas/E4.md`.

## Spec
`openspec/changes/us-28-sin-cobro-averia-titular/specs/tarifa-prestamo/spec.md` (delta ADDED sobre `tarifa-prestamo`; se archiva en esta rama y pasa a `openspec/specs/tarifa-prestamo/spec.md`).

## Tabla CA → test
Fichero: `apps/api/test/e4-us-28.test.ts`

| CA | Test |
|---|---|
| CA1 | `[US-28] CA1 …` (titular reporta grave durante el préstamo, no se cobra; control a 46 min) |
| CA1b | `[US-28] CA1b …` (función pura `titularReportoGrave`) |
| CA2 | `[US-28] CA2 …` (sin cobro aunque el viaje tuviera importe) |
| CA2b | `[US-28] CA2b …` (instante, vehículo y estado de la incidencia) |
| CA2c | `[US-28] CA2c …` (bono vigente registrado y devolución en zona sin cargo) |
| CA3 | `[US-28] CA3 …` (sin recargo aunque el viaje exceda 4 h; `excedido` se mantiene) |
| CA4 | `[US-28] CA4 …` (incidencia leve no anula el cobro) |
| CA5 | `[US-28] CA5 …` (grave de otra persona no anula el cobro) |

## Resultado de la revisión
Revisión de código: `docs/trabajo/revisiones/US-28-code-v1.md`, veredicto **APPROVED**, sin hallazgos.
Tests de la revisión de tests: `docs/trabajo/revisiones/US-28-tests-v1.md`, veredicto **TESTS OK**.

## Verificación local
- `npm test`: API 21 ficheros, 185 tests en verde; web 3 ficheros, 19 tests en verde.
- `npm run build`: sin errores.

## Aviso
Conflicto textual previsible con `us-22-recargo-exceso` en `apps/api/src/routes/prestamos.ts` (ambas ramas tocan `importeCent`/`recargoCent`). Resolución esperada: `recargoCent = sinCargo ? 0 : calcularRecargo(excedido)` al fusionar US-22.
