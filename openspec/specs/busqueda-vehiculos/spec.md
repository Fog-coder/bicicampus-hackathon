# busqueda-vehiculos Specification

## Purpose

TBD - created by archiving change us-3-buscar-vehiculos. Update Purpose after archive.

## Requirements

### Requirement: Listar vehículos de estaciones activas

`GET /vehiculos` (montado bajo `/api`, ver api-base; ruta real `GET /api/vehiculos`) DEBE responder 200 con un array JSON (sin envoltorio) de vehículos. Cada elemento DEBE tener los campos `id`, `tipo`, `estacionId`, `estado`, `bateria` (`null` en bicis) y `zonaId` (id de la zona si el vehículo está `FUERA_DE_ESTACION`; `null` en cualquier otro caso), más los campos `reservable` y `marca` definidos en el requisito «Reservabilidad y marca de batería baja». DEBEN aparecer los vehículos cuya estación tiene `activa = true` y los vehículos `FUERA_DE_ESTACION` (que tienen `estacionId = null`); los de una estación inactiva no aparecen. La lista DEBE estar ordenada ascendentemente por `id` con comparación de texto simple (`a.id < b.id`), de modo que `B-…` precede a `P-…`. Sin parámetros se devuelven todos (80 con la semilla). (Origen: E1 R1, R7, CR1 C8, [US-3], [US-4], [US-15])

#### Scenario: [US-3] CA8 vehículos de una estación inactiva

- **GIVEN** los datos semilla, donde "ST-09" tiene `activa = false` y no tiene vehículos, más un vehículo `B-901` (`BICI`, `DISPONIBLE`, `bateria = null`) insertado con `estacion_id = 'ST-09'`
- **WHEN** se consulta `GET /api/vehiculos?estacionId=ST-09`
- **THEN** la respuesta es 200 con una lista vacía (`[]`)
- **AND** `GET /api/vehiculos` sin filtros devuelve 80 vehículos y ninguno tiene `id` = "B-901"
- **AND** `GET /api/vehiculos?estacionId=ST-08` devuelve 7 vehículos (control: el vacío procede de la regla `activa = false` y no de que la ruta falle)

#### Scenario: [US-3] CA9 orden por id

- **GIVEN** los datos semilla (sin el vehículo insertado de CA8)
- **WHEN** se consulta `GET /api/vehiculos`
- **THEN** la respuesta es 200 con 80 vehículos y sus `id`, en orden, son B-001 a B-060 seguidos de P-001 a P-020

#### Scenario: [US-15] CA1 el catálogo muestra el patinete fuera de estación con su zona

- **GIVEN** los datos semilla tras ejecutar `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', estacion_id=NULL, zona_id='Z-01' WHERE id='P-017'`
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE`
- **THEN** la respuesta es 200 con 20 patinetes, P-001 a P-020 en orden
- **AND** P-017 tiene `estado = "FUERA_DE_ESTACION"`, `zonaId = "Z-01"` y `estacionId = null`
- **AND** P-018 tiene `estado = "DISPONIBLE"`, `estacionId = "ST-07"` y `zonaId = null`

### Requirement: Filtros por tipo, estación y disponibilidad

El parámetro `tipo` (`BICI` o `PATINETE`) DEBE devolver solo vehículos de ese tipo. `estacionId` DEBE devolver solo vehículos con ese `estacionId`. `estado` (uno de `DISPONIBLE`, `RESERVADO`, `EN_USO`, `AVERIADO`, `FUERA_DE_ESTACION`) DEBE devolver solo vehículos con ese `estado`. `soloDisponibles=true` DEBE devolver solo vehículos con `estado = DISPONIBLE` (excluye por tanto `FUERA_DE_ESTACION`); `soloDisponibles=false` o ausente no filtra por estado. Todos los filtros presentes se combinan con Y. (Origen: E1 R5, CR1 C4 y C8, [US-3], [US-15])

**Validación.** Los parámetros DEBEN validarse con zod. Valores válidos: `tipo` en {`BICI`, `PATINETE`}; `estado` en {`DISPONIBLE`, `RESERVADO`, `EN_USO`, `AVERIADO`, `FUERA_DE_ESTACION`}; `soloDisponibles` en {`true`, `false`}; `bateriaMin` entero decimal de 0 a 100 (sin decimales, signo ni texto). Un valor inválido DEBE responder HTTP 422 con `{ "code": "VALIDATION_ERROR", "message": <texto> }`, sin ignorar el filtro ni devolver la lista sin filtrar (decisión del proyecto 422 `VALIDATION_ERROR`). Los parámetros desconocidos se ignoran. Solo el caso de `estado` inválido tiene escenario ([US-15] CA4); los valores inválidos de `tipo`, `soloDisponibles` y `bateriaMin` quedan fuera de alcance de estas historias. (Origen: E1 R5, CR1 C8, decisión del proyecto sobre validación, [US-3], [US-15])

#### Scenario: [US-3] CA1 filtro por tipo

- **GIVEN** los datos semilla
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE`
- **THEN** la respuesta es 200 con 20 vehículos, de P-001 a P-020 en orden

#### Scenario: [US-3] CA5 filtro por estación

- **GIVEN** los datos semilla
- **WHEN** se consulta `GET /api/vehiculos?estacionId=ST-08`
- **THEN** la respuesta es 200 con 7 vehículos cuyos `id` son, en orden, B-056, B-057, B-058, B-059, B-060, P-019, P-020

#### Scenario: [US-3] CA6 solo disponibles

- **GIVEN** los datos semilla, donde B-060 está `AVERIADO`
- **WHEN** se consulta `GET /api/vehiculos?estacionId=ST-08&soloDisponibles=true`
- **THEN** la respuesta es 200 con 6 vehículos (B-056 a B-059, P-019, P-020) y B-060 no aparece

#### Scenario: [US-3] CA7 filtros combinados con Y

- **GIVEN** los datos semilla
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE&estacionId=ST-07&bateriaMin=19`
- **THEN** la respuesta es 200 con un único vehículo, P-018

#### Scenario: [US-15] CA2 filtro por estado

- **GIVEN** los datos semilla tras ejecutar `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', estacion_id=NULL, zona_id='Z-01' WHERE id='P-017'`
- **WHEN** se consulta `GET /api/vehiculos?estado=FUERA_DE_ESTACION`
- **THEN** la respuesta es 200 con un único vehículo, P-017, con `estado = "FUERA_DE_ESTACION"` y `zonaId = "Z-01"`

#### Scenario: [US-15] CA3 solo disponibles excluye los fuera de estación

- **GIVEN** los datos semilla tras ejecutar `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', estacion_id=NULL, zona_id='Z-01' WHERE id='P-017'`
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE&soloDisponibles=true`
- **THEN** la respuesta es 200, P-017 no aparece y todos los vehículos devueltos tienen `estado = "DISPONIBLE"`
- **AND** `GET /api/vehiculos?tipo=PATINETE` devuelve 20 patinetes entre los que sí está P-017 (control: la ausencia procede de `soloDisponibles` y no de que el catálogo oculte los fuera de estación)

#### Scenario: [US-15] CA4 estado inválido

- **GIVEN** los datos semilla
- **WHEN** se consulta `GET /api/vehiculos?estado=OTRO`
- **THEN** la respuesta es 422 con `{ "code": "VALIDATION_ERROR", "message": <texto no vacío> }`

### Requirement: Filtro de batería mínima

`bateriaMin` (entero de 0 a 100) DEBE devolver solo vehículos con `bateria >= bateriaMin`. Como solo los patinetes tienen batería, la mera presencia de `bateriaMin` (incluido `0`) excluye las bicis (`bateria = null`), con o sin `tipo`. Con `tipo=BICI` y `bateriaMin` el resultado es siempre la lista vacía. (Origen: E1 R5, [US-3])

#### Scenario: [US-3] CA2 filtro por batería mínima

- **GIVEN** los datos semilla (P-017 con batería 20, P-018 con 19, P-019 con 10, P-020 con 5)
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE&bateriaMin=20`
- **THEN** la respuesta es 200 con 17 patinetes, P-001 a P-017, y P-018, P-019 y P-020 no aparecen

#### Scenario: [US-3] CA3 bateriaMin solo devuelve patinetes

- **GIVEN** los datos semilla
- **WHEN** se consulta `GET /api/vehiculos?tipo=BICI&bateriaMin=50`
- **THEN** la respuesta es 200 con una lista vacía (`[]`)

#### Scenario: [US-3] CA4 bateriaMin sin tipo

- **GIVEN** los datos semilla (P-013 con batería 52, P-014 con 48)
- **WHEN** se consulta `GET /api/vehiculos?bateriaMin=50`
- **THEN** la respuesta es 200 con 13 patinetes, P-001 a P-013, y ninguna bici

### Requirement: Reservabilidad y marca de batería baja

Cada patinete de `GET /api/vehiculos` DEBE llevar `reservable` (boolean) y `marca` (`"batería baja"` o `null`). La `marca` DEBE depender solo de la batería: un patinete con `bateria < 20` DEBE tener `marca = "batería baja"`; con `bateria >= 20`, `marca = null`. `reservable` DEBE ser `false` si `bateria < 20` o si `estado = FUERA_DE_ESTACION`; en cualquier otro caso con `bateria >= 20`, `true`. Un patinete no reservable DEBE seguir apareciendo en la lista (ni la marca ni el estado lo filtran). (Origen: E1 R6, CR1 C8, [US-4], [US-15])

Fuera de alcance (sin escenario): los valores en bicis (decisión en design.md de [US-4]: `reservable = true`, `marca = null`) y el efecto de estados distintos de `FUERA_DE_ESTACION` sobre `reservable`. La ficha de estación no cambia.

#### Scenario: [US-4] CA1 patinete con batería baja

- **GIVEN** los datos semilla, donde P-018 tiene `bateria = 19` en "ST-07"
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE&estacionId=ST-07`
- **THEN** la respuesta es 200 con un único vehículo, P-018, con `reservable = false` y `marca = "batería baja"`

#### Scenario: [US-4] CA2 batería en el límite

- **GIVEN** los datos semilla, donde P-017 tiene `bateria = 20` en "ST-06"
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE&estacionId=ST-06`
- **THEN** la respuesta es 200 con P-015, P-016 y P-017 en orden
- **AND** P-017 tiene `reservable = true` y `marca = null`

#### Scenario: [US-4] CA3 el patinete con batería baja se muestra aunque no sea reservable

- **GIVEN** los datos semilla, donde P-020 tiene `bateria = 5`
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE`
- **THEN** la respuesta es 200 con 20 patinetes y P-020 está en la lista con `reservable = false` y `marca = "batería baja"`

#### Scenario: [US-15] CA5 el patinete fuera de estación no es reservable aunque su batería lo permita

- **GIVEN** los datos semilla tras ejecutar `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', estacion_id=NULL, zona_id='Z-01' WHERE id='P-017'` (P-017 conserva `bateria = 20`)
- **WHEN** se consulta `GET /api/vehiculos?tipo=PATINETE`
- **THEN** la respuesta es 200 con 20 patinetes y P-017 tiene `estado = "FUERA_DE_ESTACION"`, `bateria = 20`, `reservable = false` y `marca = null`
- **AND** P-015 (`DISPONIBLE`, `bateria = 44`) tiene `reservable = true` y `marca = null`, y P-018 (`bateria = 19`) tiene `reservable = false` y `marca = "batería baja"` (control: la regla de batería de [US-4] no cambia y `reservable = false` en P-017 procede del estado)
