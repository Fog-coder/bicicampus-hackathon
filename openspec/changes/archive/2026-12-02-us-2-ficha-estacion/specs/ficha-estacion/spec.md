## ADDED Requirements

### Requirement: Ficha de estación activa

`GET /estaciones/:id` (montado bajo el prefijo `/api`, ver api-base; ruta real `GET /api/estaciones/:id`) DEBE responder 200 con un objeto JSON (sin envoltorio) con los campos `id`, `nombre`, `capacidad`, `bicisDisponibles`, `patinetesDisponibles`, `docksLibres` (enteros), `semaforo` y `vehiculos` (array). Las cifras y el semáforo DEBEN salir de `calcularDisponibilidad` ya implementada (`apps/api/src/domain/estaciones.ts`) y fijada en `openspec/specs/estaciones-disponibilidad/spec.md` (R2, R3, R4), sin redefinirla. El esquema SQLite (`apps/api/src/schema.sql`) y `seed(db)` (`apps/api/src/seed.ts`) son los de esa spec y no se modifican; la ruta se añade al router existente `apps/api/src/routes/estaciones.ts`, ya montado en `/api` desde `app.ts`. Los campos `nombre`, `capacidad` y `semaforo` y la forma del objeto son contrato asumido que NINGÚN criterio de la historia verifica (CA1 solo verifica `id` y las tres cifras); queda fuera de lo que cubren los tests de US-2 hasta resolver la pregunta abierta 4. (Origen: E1 R2, R3, R4, [US-2])

#### Scenario: [US-2] CA1 ficha de estación activa

- **GIVEN** los datos semilla (B-060 `AVERIADO` en "ST-08", capacidad 16)
- **WHEN** se consulta `GET /api/estaciones/ST-08`
- **THEN** la respuesta es 200 con `id` = "ST-08", `bicisDisponibles` = 4, `patinetesDisponibles` = 2 y `docksLibres` = 9

### Requirement: Vehículos de la ficha

El array `vehiculos` DEBE contener todos los vehículos con `estacion_id` igual a la estación, en cualquier estado (incluido `AVERIADO`), y ninguno más. Cada elemento DEBE incluir `id`, `tipo`, `estacionId`, `estado` y `bateria` (`null` en bicis), con los nombres y valores del diccionario de datos de E1. La forma de cada elemento (`tipo`, `estacionId`, `estado`, `bateria`) y la inclusión del vehículo averiado son contrato asumido sin criterio de la historia: solo el orden por `id` y la lista de ids están cubiertos por CA2; el resto queda fuera de los tests de US-2 hasta resolver la pregunta abierta 4. DEBE estar ordenado ascendentemente por `id` con comparación de texto simple por código (`a.id < b.id`); los ids tienen formato fijo, por lo que `B-…` precede a `P-…`. (Origen: E1 R7 y diccionario de datos, [US-2])

#### Scenario: [US-2] CA2 vehículos de la ficha ordenados por id

- **GIVEN** los datos semilla
- **WHEN** se consulta `GET /api/estaciones/ST-08`
- **THEN** los `id` de `vehiculos`, en orden, son exactamente ["B-056", "B-057", "B-058", "B-059", "B-060", "P-019", "P-020"]

### Requirement: Estación inactiva o inexistente

`GET /api/estaciones/:id` DEBE responder 404 si la estación tiene `activa = false` (los vehículos de una estación inactiva no se muestran) o si no existe. La épica no define código de error para este caso, por lo que NO se usa el formato `{ code, message }` de 409/422; basta el estado 404 (ver pregunta abierta 2). (Origen: E1 R1 y ejemplo "Inactiva", [US-2])

#### Scenario: [US-2] CA3 estación inactiva

- **GIVEN** los datos semilla, donde "ST-09" tiene `activa = false`
- **WHEN** se consulta `GET /api/estaciones/ST-09`
- **THEN** la respuesta es 404
- **Y** en el mismo seed y por la misma ruta, `GET /api/estaciones/ST-08` responde 200 (así el 404 de ST-09 procede de la regla `activa = false` y no de que la ruta no exista)

## Preguntas abiertas

Ninguna bloquea CA1-CA3 (no hay BLOQUEADOS); son decisiones del spec-creator que el DEV debe confirmar. Las preguntas 2 y 4 requieren decisión de la persona, porque implican cambiar la historia.

1. La épica no fija el contrato JSON de la ficha. Se asume: objeto plano con los campos de US-1 más `vehiculos`, y cada vehículo con `id`, `tipo`, `estacionId`, `estado`, `bateria`. No se incluye `reservable` ni "batería baja" (E1 R6); si debe aparecer en la ficha, es un criterio nuevo en la historia.
2. La épica no define cuerpo ni código para el 404. Se asume que un id inexistente se trata igual que uno inactivo y que el cuerpo no está especificado (los tests solo comprueban el estado 404 más el 200 de una estación activa por la misma ruta, ver CA3). Opción mínima si se quiere separar de verdad inactiva de inexistente: añadir a la historia un criterio con código y cuerpo concretos (p. ej. `{ code, message }`); la spec no lo inventa.
3. Nota de trazabilidad: la historia escribe `GET /estaciones/ST-08`; la ruta real lleva el prefijo `/api` (api-base).
4. Ningún criterio cubre la forma de la ficha (`nombre`, `capacidad`, `semaforo`, campos de cada vehículo, `bateria` = `null` en bicis, B-060 presente). Opción mínima: añadir a la historia un CA4, p. ej. "Cuando se consulta `GET /api/estaciones/ST-08`, Entonces `nombre` = "Acceso Camino de Vera", `capacidad` = 16, `semaforo` = "NORMAL"; B-060 figura con `estado` = "AVERIADO" y `bateria` = null; P-019 con `bateria` = 10". Si no se añade, la forma queda fuera de US-2 tal como declara la spec.
