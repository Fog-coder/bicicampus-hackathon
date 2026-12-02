## MODIFIED Requirements

### Requirement: Listar vehículos de estaciones activas

`GET /vehiculos` (montado bajo `/api`, ver api-base; ruta real `GET /api/vehiculos`) DEBE responder 200 con un array JSON (sin envoltorio) de vehículos. Cada elemento DEBE tener los campos `id`, `tipo`, `estacionId`, `estado`, `bateria` (`null` en bicis), más los campos `reservable` y `marca` definidos en el requisito «Reservabilidad y marca de batería baja». Solo DEBEN aparecer vehículos cuya estación tiene `activa = true`; los de una estación inactiva no aparecen. La lista DEBE estar ordenada ascendentemente por `id` con comparación de texto simple (`a.id < b.id`), de modo que `B-…` precede a `P-…`. Sin parámetros se devuelven todos (80 con la semilla). (Origen: E1 R1, R7, [US-3], [US-4])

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

## ADDED Requirements

### Requirement: Reservabilidad y marca de batería baja

Cada patinete de `GET /api/vehiculos` DEBE llevar `reservable` (boolean) y `marca` (`"batería baja"` o `null`). Un patinete con `bateria < 20` DEBE tener `reservable = false` y `marca = "batería baja"`; con `bateria >= 20` DEBE tener `reservable = true` y `marca = null`. Un patinete con batería baja DEBE seguir apareciendo en la lista (la marca no lo filtra). (Origen: E1 R6, [US-4])

Fuera de alcance de esta historia (sin escenario): los valores en bicis (decisión en design.md: `reservable = true`, `marca = null`) y el efecto del `estado` del vehículo sobre `reservable`, que no influye en US-4. La ficha de estación no cambia.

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
