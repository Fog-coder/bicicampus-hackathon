VEREDICTO: APPROVED
Historia: US-7 · Spec: openspec/changes/us-7-desbloquear-vehiculo/specs/desbloqueo-vehiculo/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos bloqueantes.

## Verificación
- `npm test`: apps/api 65/65 en verde (7 ficheros); apps/web 11/11 en verde.
- `npm run build`: tsc del API y vite del web sin errores.
- Cambios en `apps/web/`: ninguno en esta historia, no hace falta `tsc` del web.
- Funciones puras: `validarDesbloqueo` y `generarCodigoPrestamo` en `apps/api/src/domain/prestamos.ts`, sin BD, reloj inyectado (`now`) y `randomInt` solo como valor por defecto del parámetro `aleatorio`. Orden R1..R6 correcto y primer fallo devuelto.
- Reutilización de US-6: `dentroDeHorario`, `UMBRAL_BATERIA_RESERVA` y `estaBloqueado` se importan, no se duplican. Errores `{ code, message }` con HTTP 409 y códigos de la épica.
- Validación: cabecera con zod; SQL con parámetros (`?`); sin secretos.
- Dinero: no aplica (la historia no maneja importes).
- Alcance: solo `POST /api/vehiculos/:id/desbloquear`, `app.ts` monta el router. Sin dependencias nuevas.

## Riesgo señalado: vehículo DISPONIBLE con estacion_id NULL
No es alcanzable con los datos ni los estados de E1/E2:
- La semilla (`seed.ts`) asigna estación a todos los vehículos DISPONIBLE y RESERVADO.
- E1 solo deja `estacionId` a null cuando el vehículo está EN_USO, y R2 rechaza EN_USO antes del INSERT.
- Que un vehículo vuelva a DISPONIBLE sin estación solo podría pasar en US-9 (devolución), que debe fijar la estación al devolver.
- Si ocurriera, el INSERT fallaría con NOT NULL en `estacion_origen_id` y la transacción haría rollback con 500. No deja datos a medias. No bloquea esta historia; conviene que US-9 garantice la estación al devolver.

## Observaciones no bloqueantes
- `hayPrestamoDesde` (routes/prestamos.ts) carga todos los préstamos del vehículo y filtra en JS. Funciona; podría hacerse con `SELECT 1 ... WHERE inicio >= ?` si el volumen crece.
- Los textos de `MENSAJES` repiten el patrón de `routes/reservas.ts`. Aceptable para la historia.
