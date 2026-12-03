VEREDICTO: TESTS OK
Historia: US-9 · Spec: openspec/changes/us-9-devolver-vehiculo/specs/devolucion-vehiculo/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

Notas de comprobación (no son hallazgos):
- Emparejamiento: los 12 criterios (CA1, CA2, CA2b, CA3, CA4, CA5, CA6, CA6b, CA7, CA8, CA9, CA10) tienen su `it('[US-9] CAn …')` en apps/api/test/e2-us-9.test.ts, con los mismos GIVEN/WHEN/THEN de la spec.
- Sin código: `npx vitest run apps/api/test/e2-us-9.test.ts` → 12/12 fallan. Causas esperadas: la ruta `POST /api/prestamos/:id/devolver` no existe (404 donde se espera 200/409/422) y `calcularMinutos` / `validarDevolucion` no están exportadas en apps/api/src/domain/prestamos.ts (TypeError en CA2b y CA6b).
- Datos de partida: coherentes con seed.ts (ST-05 cap. 12 con 8 vehículos; ST-07 cap. 12 con 6 vehículos todos DISPONIBLE, así que las 6 filas LLENA la dejan en 0 docks libres; ST-09 inactiva; ST-99 inexistente; B-001 y B-002 DISPONIBLE en ST-01) y con las columnas de `prestamo` de schema.sql.
- Alcance: `git status --porcelain` solo muestra `apps/api/test/e2-us-9.test.ts` y `openspec/changes/us-9-devolver-vehiculo/` (no hay ficheros fuera de los permitidos); `git diff --name-only main...HEAD` vacío.
- Endpoints de la spec: `POST /api/vehiculos/:id/reservar` (CA9) existe en routes/reservas.ts.
- Pendiente de diseño, sin criterio (no bloquea): la respuesta ante un préstamo inexistente o ya FINALIZADO (404 NOT_FOUND según design, Riesgos). Lo dejo anotado para el DEV.
- Sin UI en esta historia: no aplican comprobaciones de tests de UI.
