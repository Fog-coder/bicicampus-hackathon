VEREDICTO: REJECT CODE
Historia: US-17 · Spec: openspec/changes/us-17-recoger-vehiculo/specs/recogida-vehiculo/spec.md · Vuelta: 1
## Hallazgos
- Sin CA · apps/api/src/routes/vehiculos.ts:68 · La ruta busca el vehículo y responde 404 `NOT_FOUND` antes de comprobar el rol; el design (`openspec/changes/us-17-recoger-vehiculo/design.md`, línea 17) fija `rol → vehículo (404)`, es decir, un usuario sin rol OPERARIO que pide un vehículo inexistente debe recibir 409 `ROL_NO_AUTORIZADO`, no 404 → Reordenar la ruta para que el rol se evalúe antes del 404 (o corregir el design si el orden deseado es vehículo → rol, vía change), y dejar el orden documentado igual en código y design.

Comprobaciones sin hallazgo (para trazabilidad):
- `npm test` completo: API 174/174 y web 19/19 en verde; `npx tsc -p apps/api/tsconfig.json --noEmit` sin errores.
- CA1 a CA7 tienen test con su id en el nombre; los datos de partida (ST-02 capacidad 14 con 11 vehículos, ST-07 capacidad 12 con 6, ST-09 inactiva, P-017 en ST-06 con batería 20, B-060 AVERIADO, u1 USUARIO, u4 OPERARIO) coinciden con `seed.ts`.
- `validarRecogida` (`apps/api/src/domain/recogida.ts`) aplica el orden rol → estado → estación → dock de la spec, sin reloj ni dependencias.
- El SELECT de docks libres (`vehiculos.ts:77-78`) es igual que el de `devolver` (`prestamos.ts:257-258`): `capacidad` menos presentes en `DISPONIBLE`, `RESERVADO`, `AVERIADO`; no cuenta `FUERA_DE_ESTACION` ni `EN_USO`.
- Validación de cuerpo con zod (`estacionId` cadena no vacía, 422 `VALIDATION_ERROR`), SQL con parámetros, códigos de error de la spec, mensajes en castellano, sin euros ni horas ni mapa/GPS.
- La cabecera `X-Usuario-Id` y el usuario desconocido responden 422 antes del cuerpo y del vehículo, como indica el design.
