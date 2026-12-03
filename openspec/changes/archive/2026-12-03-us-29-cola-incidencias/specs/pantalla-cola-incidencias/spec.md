# pantalla-cola-incidencias Specification

## Purpose

Sección "Cola del operario" de la pantalla web (`<App />`). Origen: épica E4 (`docs/epicas/E4.md`, `## Wireframe orientativo`), historia [US-29] (issue #78). Consume `GET /api/incidencias` de `reporte-incidencias`. Los nombres de elementos, el JSON de los mocks y las peticiones están en `design.md`.

## ADDED Requirements

### Requirement: Pantalla de la cola del operario

Convenciones: pantalla `<App />` con `fetch` mockeado; el usuario de demo es el del selector "Usuario de demo" (por defecto `u1`). Con el usuario de demo `u4` (`OPERARIO`) la pantalla DEBE mostrar la sección con nombre accesible "Cola del operario" y llamar a `GET /api/incidencias?estado=ABIERTA` con la cabecera `X-Usuario-Id: u4`; con cualquier otro usuario de demo la sección no existe y no hace esa petición. La sección DEBE listar las incidencias en el mismo orden en que las devuelve la API y cada fila DEBE mostrar la gravedad ("GRAVE" o "LEVE"), el id del vehículo, el tipo ("Frenos", "Luces"), la descripción entre comillas dobles, el estado ("ABIERTA") y un botón "Tomar". (Origen: E4 R8 y R10, `## Wireframe orientativo`, [US-29] CA8)

#### Scenario: [US-29] CA8 la pantalla muestra la cola del operario

- **GIVEN** los datos del mock de `design.md` (el selector arranca en `u1` y la sección "Cola del operario" no existe: control) y `GET /api/incidencias?estado=ABIERTA` mockeado con 200 y las filas B-060 `GRAVE` `FRENOS` y B-004 `LEVE` `LUCES`, en ese orden
- **WHEN** el usuario elige "Pau Gisbert (u4)" en "Usuario de demo"
- **THEN** aparece la sección "Cola del operario" con 2 filas; la primera contiene "GRAVE", "B-060", "Frenos", "\"Freno trasero sin respuesta\"", "ABIERTA" y un botón "Tomar"; la segunda contiene "LEVE", "B-004", "Luces", "\"Luz trasera no enciende\"", "ABIERTA" y un botón "Tomar"; y `fetch` recibió `GET /api/incidencias?estado=ABIERTA` con la cabecera `X-Usuario-Id: u4`
