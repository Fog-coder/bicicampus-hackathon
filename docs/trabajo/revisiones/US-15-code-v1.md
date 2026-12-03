VEREDICTO: APPROVED
Historia: US-15 · Spec: openspec/changes/us-15-catalogo-fuera-de-estacion/specs/busqueda-vehiculos/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

## Verificaciones
- `npm test` completo: API 18 ficheros / 161 tests en verde; web 3 ficheros / 19 tests en verde.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.
- CA1 a CA5 tienen test con su id en el nombre (`apps/api/test/cr1-us-15.test.ts`) y cubren los controles de la spec (CA3: sin P-017 con `soloDisponibles` y 20 con P-017 sin el filtro).
- Endpoint y 422 `VALIDATION_ERROR` para `estado` inválido según spec y design. Orden por `id` sin cambios.
- Alcance del diff (uncommitted, rama `cr1-us-15-catalogo-fuera-de-estacion`): solo `apps/api/src/domain/vehiculos.ts` y `apps/api/src/routes/vehiculos.ts` más el change de OpenSpec, tests e informes. Sin cambios en `apps/web/`, sin dependencias nuevas.
- Sin `style` ni UI nueva; sin mapa, GPS, login ni tiempo real. Castellano en mensajes de negocio.
- Céntimos y reloj: no aplican a esta historia (no hay importes ni fechas).

## Punto valorado: `evaluarReserva` aplica `reservable=false` a bicis FUERA_DE_ESTACION
Decisión: inocuo, no es hallazgo.
- CR1 C2 (`docs/epicas/CR1.md`): solo los `PATINETE` pueden hacer devolución libre, así que ninguna bici entra en `FUERA_DE_ESTACION` por la vía de devolución.
- No hay otra escritura de `estado = 'FUERA_DE_ESTACION'` que pueda aplicarse a una bici (`apps/api/src/routes/prestamos.ts:309` solo se alcanza con `zonaId` y ese flujo rechaza bicis).
- La semilla no tiene bicis fuera de estación.
- Por tanto la rama bici de `evaluarReserva` no es alcanzable hoy. Si aun así existiera, `reservable=false` sería lo correcto (una bici fuera de estación no es reservable), y no contradice la spec, que solo define `reservable=true` para bicis dentro de estación.
- Nota para US-17 (fuera de alcance aquí): `recoger` deja `zona_id` sin limpiar si no se toca, y la SELECT devuelve `zonaId` crudo. Hoy `zona_id` solo es no nulo con `FUERA_DE_ESTACION`, así que el requisito «zonaId null en cualquier otro caso» se cumple; US-17 debe poner `zona_id = NULL` al salir de FUERA_DE_ESTACION.
