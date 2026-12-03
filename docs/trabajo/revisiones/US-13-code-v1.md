VEREDICTO: APPROVED
Historia: US-13 · Spec: openspec/changes/us-13-devolver-patinete-zona-libre/specs/devolucion-vehiculo/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

Comprobaciones realizadas:
- `npm test`: API 13 ficheros y 118 tests en verde; web 3 ficheros y 19 tests en verde.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.
- Web no modificada: no aplica `npx tsc -p apps/web`.
- Alcance: todos los ficheros modificados o nuevos están en `apps/api/`, `openspec/`, `docs/trabajo/`. `.claude/launch.json` y `docs/trabajo/issues/US-1[4-7].md` quedan fuera del commit por norma.
- Coherencia con la spec y el design: la entrada usa zod con `.strict()` y unión de exactamente uno de `estacionId`/`zonaId` (422 `VALIDATION_ERROR`); la zona se valida tras el préstamo y antes de las reglas de negocio; el orden R7 → tipo → PROHIBIDA → recuento coincide con `validarDevolucionLibre`; `contarDevolucionesLibres` usa `fin <= now` y `now - fin < 7×24 h`; la transacción de éxito en zona fija `FUERA_DE_ESTACION`, `estacion_id = NULL`, `zona_id` y `zona_destino_id`; el rechazo no escribe nada.
- Devolución en estación sin cambios de comportamiento: `zona_id = NULL` y `zona_destino_id = NULL`, y no cuenta para el límite.
- CA1–CA13 y CA6b/CA9b tienen su test con el id en el nombre en `apps/api/test/cr1-us-13.test.ts`; `[US-9] CA10` retirado y sustituido por `[US-13] CA11`, según la spec.
- Cambio en `e2-us-7.test.ts` (`toEqual` → `toMatchObject`): se considera aceptable porque es consecuencia de la columna nueva y los valores comprobados son los mismos. Nota: `toMatchObject` deja de detectar columnas extra; no bloquea.
- Sin dependencias nuevas, sin secretos, sin SQL concatenado (todo con parámetros).
