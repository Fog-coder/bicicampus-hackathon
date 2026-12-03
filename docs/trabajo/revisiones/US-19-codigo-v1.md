VEREDICTO: APPROVED
Historia: US-19 · Spec: openspec/changes/us-19-importe-prestamo/specs/tarifa-prestamo/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

## Detalle de la revisión (no bloqueante)
- Tests: `npx vitest run apps/api/test/e3-us-19.test.ts` pasa 7/7 (CA1, CA2, CA3, CA3b, CA4, CA5, CA5b). `npx vitest run apps/api/test/e2-us-7.test.ts` pasa 19/19. `npm test` pasa en API (111/111) y web (19/19).
- Typecheck: `npx tsc -p apps/api/tsconfig.json --noEmit` sin errores.
- Coherencia con spec y design: `calcularImporteBase(tipo, minutos)` devuelve céntimos enteros con la fórmula de la spec (BICI: 0 si <=30, si no 50*ceil((m-30)/15); PATINETE: 50+15*m). Los valores de CA3b y CA5b coinciden. La ruta `POST /api/prestamos/:id/devolver` devuelve `importeCent`, `recargoCent` (0) y `bonoAplicado` (null) y los guarda en `prestamo` dentro de la transacción de devolución. No hay endpoints nuevos.
- Schema: columnas `importe_cent`, `recargo_cent`, `bono_aplicado` añadidas a `CREATE TABLE IF NOT EXISTS prestamo`, sin migraciones (decisión del equipo). El riesgo de la base local ya existente está recogido en design.md.
- Ajuste en `apps/api/test/e2-us-7.test.ts`: el diff solo añade `importe_cent`, `recargo_cent` y `bono_aplicado` con valor `null` al `toEqual` de CA1 de US-7. Nada más cambia.
- Coherencia con `docs/epicas/E3.md` (tabla "Tarifas" y ejemplos de la sección de casos): 30 min gratis, 0,50 € por bloque de 15 min, patinete 0,50 € + 0,15 €/min. Los importes en céntimos (50, 100, 200) equivalen a esos ejemplos.
- Requisitos no funcionales de E0: no hay textos de UI nuevos. Importes en céntimos enteros. Sin mapa, GPS, tiempo real ni login.
- Estándares de CLAUDE.md: la tarifa es función pura sin reloj (el reloj interviene en `calcularMinutos`, como indica el design). Validación de entrada sin cambios (zod). Sin SQL nuevo con concatenación: el `UPDATE` usa parámetros.
- Sin secretos ni dependencias nuevas.
- Alcance: `git status` muestra cambios de código solo en `apps/api/src/`, `apps/api/test/` y `openspec/` / `docs/trabajo/`. Dentro de lo esperado.
