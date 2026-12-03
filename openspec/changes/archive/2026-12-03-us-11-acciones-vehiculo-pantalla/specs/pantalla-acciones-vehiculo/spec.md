# pantalla-acciones-vehiculo Specification

## Purpose

Acciones de reservar, desbloquear y devolver desde la pantalla web (`<App />`). Origen: épica E2 (`docs/epicas/E2.md`, `## Wireframe orientativo`), historia [US-11] (issue #48). El change cubre API y UI: consume `reserva-vehiculo`, `desbloqueo-vehiculo` y `devolucion-vehiculo`, y añade a esta última, por decisión del DEV, `GET /api/prestamos/en-curso` (delta en `specs/devolucion-vehiculo/spec.md`) para recuperar el préstamo al abrir la pantalla. Los nombres de elementos, el JSON de los mocks y las peticiones están en `design.md`.

## ADDED Requirements

### Requirement: Ficha del vehículo con acciones

Convenciones: pantalla `<App />` con `fetch` mockeado; usuario de demo por defecto `u1`; el estado semilla es el de E1. Cada fila de "Lista de vehículos" DEBE tener un botón "Ficha". Al pulsarlo DEBE mostrarse la sección con nombre accesible "Ficha de vehículo" con el título (la estación es el nombre de la estación del vehículo): para un patinete `<id> · Patinete · <estación> · batería <n> %`; para una bici, que no tiene batería (`bateria` null), `<id> · Bici · <estación>` sin el trozo `· batería <n> %` (p. ej. `B-001 · Bici · Ágora`). La ficha DEBE mostrar además el estado del vehículo como texto y los botones "Reservar 10 min" y "Desbloquear". No hay petición nueva: los datos son los de la fila. (Origen: E2 `## Wireframe orientativo`, [US-11] CA1)

#### Scenario: [US-11] CA1 ficha del vehículo con acciones

- **GIVEN** los datos semilla servidos por el mock de `design.md` (P-004 `DISPONIBLE` en `ST-01` "Ágora" con batería 88) y la sección "Ficha de vehículo" ausente antes de pulsar (control)
- **WHEN** el usuario pulsa "Ficha" en la fila P-004 de "Lista de vehículos"
- **THEN** la sección "Ficha de vehículo" contiene los textos "P-004", "Patinete", "Ágora", "batería 88 %" y "DISPONIBLE", y los botones "Reservar 10 min" y "Desbloquear"; y, para una bici, al pulsar "Ficha" en la fila B-001 (`DISPONIBLE`, `ST-01`, `bateria` null) el título de la sección es exactamente "B-001 · Bici · Ágora" y la sección no contiene el texto "batería"

### Requirement: Reservar desde la pantalla

Al pulsar "Reservar 10 min" DEBE llamar a `POST /api/vehiculos/<id>/reservar` con la cabecera `X-Usuario-Id` igual al usuario de demo seleccionado, y, si la respuesta es 201, mostrar en la ficha el estado "RESERVADO" en lugar de "DISPONIBLE". (Origen: E2 R6, spec `reserva-vehiculo`, [US-11] CA2)

#### Scenario: [US-11] CA2 reservar desde la pantalla

- **GIVEN** la ficha de P-002 (`DISPONIBLE`, `ST-01`, batería 96) abierta y `POST /api/vehiculos/P-002/reservar` mockeado con 201 y la Reserva `RES-T1` de `design.md`
- **WHEN** el usuario pulsa "Reservar 10 min"
- **THEN** `fetch` recibe `POST /api/vehiculos/P-002/reservar` con la cabecera `X-Usuario-Id: u1`, y la sección "Ficha de vehículo" muestra "RESERVADO" y ya no muestra "DISPONIBLE"

### Requirement: Desbloquear desde la pantalla y ver el préstamo

Al pulsar "Desbloquear" DEBE llamar a `POST /api/vehiculos/<id>/desbloquear` con la cabecera `X-Usuario-Id`, y, si la respuesta es 201 con un Prestamo, mostrar el bloque con nombre accesible "Tu préstamo" que contiene el título "Tu préstamo <codigo>" y la línea "<vehiculoId> · desde <estación de origen>" (nombre de la estación de `estacionOrigenId`). (Origen: E2 R2, spec `desbloqueo-vehiculo`, [US-11] CA3)

#### Scenario: [US-11] CA3 desbloquear desde la pantalla y ver el préstamo

- **GIVEN** la ficha de B-001 (`DISPONIBLE` en `ST-01` "Ágora") abierta, la región "Tu préstamo" ausente (control) y `POST /api/vehiculos/B-001/desbloquear` mockeado con 201 y el Prestamo `PRE-T1` con `codigo` "BC-7K3Q" de `design.md`
- **WHEN** el usuario pulsa "Desbloquear"
- **THEN** `fetch` recibe `POST /api/vehiculos/B-001/desbloquear` con la cabecera `X-Usuario-Id: u1`, y aparece la región "Tu préstamo" con el título "Tu préstamo BC-7K3Q" y el texto "B-001 · desde Ágora"

### Requirement: Aviso del error de negocio al reservar o desbloquear

Si la respuesta de `POST /api/vehiculos/<id>/reservar` o `.../desbloquear` no es 2xx y su cuerpo trae `{ code }`, DEBE mostrar en la ficha un `<p role="alert">` con el texto del error y NO DEBE mostrar el bloque "Tu préstamo". Para `code = BATERIA_INSUFICIENTE` el texto es exactamente "Este patinete no tiene batería suficiente (BATERIA_INSUFICIENTE)". Para cualquier otro `code` el texto es `<message> (<code>)` si el cuerpo trae `message` no vacío y `<code>` solo si no lo trae. (Origen: E2 R5, `## Wireframe orientativo`, [US-11] CA4)

#### Scenario: [US-11] CA4 error de batería insuficiente

- **GIVEN** la ficha de P-018 (`DISPONIBLE`, `ST-07`, batería 19) abierta y `POST /api/vehiculos/P-018/desbloquear` mockeado con estado 409 y cuerpo `{ "code": "BATERIA_INSUFICIENTE" }`
- **WHEN** el usuario pulsa "Desbloquear"
- **THEN** la ficha contiene un `role="alert"` con el texto exacto "Este patinete no tiene batería suficiente (BATERIA_INSUFICIENTE)" y no existe la región "Tu préstamo"; y, como control, no había ningún `role="alert"` en la ficha antes de pulsar

### Requirement: Préstamo en curso al abrir la pantalla

Al montar `<App />` y cada vez que cambia el selector "Usuario de demo", DEBE llamar a `GET /api/prestamos/en-curso` con la cabecera `X-Usuario-Id` del usuario seleccionado. Si la respuesta trae `prestamo` distinto de `null`, DEBE mostrar el bloque "Tu préstamo" con el título "Tu préstamo <codigo>", la línea "<vehiculoId> · desde <estación de origen>", un cronómetro con el tiempo transcurrido `HH:MM:SS` (`ahora − inicio`, segundos enteros hacia abajo, dos dígitos por campo), el selector "Devolver en" y el botón "Devolver". Si trae `prestamo: null`, NO DEBE mostrar el bloque. (Origen: E2 `## Wireframe orientativo`, spec `devolucion-vehiculo` (`GET /api/prestamos/en-curso`), [US-11] CA5)

#### Scenario: [US-11] CA5 préstamo en curso al abrir la pantalla

- **GIVEN** `Date` fijado en `2026-12-01T08:33:41.000Z` (23 min 41 s después del `inicio` `2026-12-01T08:10:00.000Z`), el mock de `design.md` con `GET /api/prestamos/en-curso` respondiendo para `X-Usuario-Id: u1` 200 `{ "prestamo": <PRE-T1 EN_CURSO de design.md> }` y para `X-Usuario-Id: u2` 200 `{ "prestamo": null }`
- **WHEN** el usuario abre la pantalla (`render(<App />)`, usuario de demo u1)
- **THEN** aparece la región "Tu préstamo" con el título "Tu préstamo BC-7K3Q", el texto "B-001 · desde Ágora", el cronómetro con el texto "00:23:41", el selector "Devolver en" y el botón "Devolver"; `fetch` recibió `GET /api/prestamos/en-curso` con `X-Usuario-Id: u1`; y, como control, al elegir "Marc Soler (u2)" en "Usuario de demo" `fetch` recibe `GET /api/prestamos/en-curso` con `X-Usuario-Id: u2` y la región "Tu préstamo" desaparece

### Requirement: Selector de estación de devolución

El bloque "Tu préstamo" DEBE incluir el selector con label "Devolver en" con una opción por cada estación de `GET /api/estaciones` (nombre como texto, id como valor, orden de la API), sin opción vacía; la opción seleccionada por defecto es la primera. DEBE incluir el botón "Devolver". La estación inactiva "Cubos (en obras)" no aparece porque la API no la devuelve. (Origen: E2 R8, E1 R1, spec `devolucion-vehiculo`, [US-11] CA6)

#### Scenario: [US-11] CA6 selector de estación de devolución

- **GIVEN** las 8 estaciones activas de la semilla en el mock de `GET /api/estaciones` (`design.md`) y el bloque "Tu préstamo" visible tras desbloquear B-001 como en el escenario CA3
- **WHEN** el usuario mira el selector "Devolver en"
- **THEN** tiene exactamente 8 opciones, "Acceso Camino de Vera", "Ágora", "Área Deportiva", "Biblioteca General", "CPI", "ETSA", "ETSID", "ETSINF" en ese orden; ninguna contiene "Cubos (en obras)"; y el bloque contiene el botón "Devolver"

### Requirement: Devolver desde la pantalla

Al pulsar "Devolver" DEBE llamar a `POST /api/prestamos/<id del préstamo>/devolver` con la cabecera `X-Usuario-Id`, cabecera `Content-Type: application/json` y cuerpo `{ "estacionId": <id de la opción elegida> }`; si la respuesta es 200 el bloque "Tu préstamo" DEBE desaparecer. (Origen: E2 R10, spec `devolucion-vehiculo`, [US-11] CA7)

#### Scenario: [US-11] CA7 devolver desde la pantalla

- **GIVEN** el bloque "Tu préstamo BC-7K3Q" visible tras desbloquear B-001 como en CA3 (Prestamo `id = "PRE-T1"`) y `POST /api/prestamos/PRE-T1/devolver` mockeado con 200 y el Prestamo `FINALIZADO` con `minutos = 40` de `design.md`
- **WHEN** el usuario elige "ETSA" en "Devolver en" y pulsa "Devolver"
- **THEN** `fetch` recibe `POST /api/prestamos/PRE-T1/devolver` con las cabeceras `X-Usuario-Id: u1` y `Content-Type: application/json` y cuerpo `{"estacionId":"ST-05"}`, y la región "Tu préstamo" ya no existe

### Requirement: Aviso del error de negocio al devolver

Si la respuesta de `POST /api/prestamos/<id>/devolver` no es 2xx y su cuerpo trae `{ code }`, DEBE mostrar en el bloque "Tu préstamo" un `<p role="alert">` con el texto de la misma regla que en "Aviso del error de negocio al reservar o desbloquear" (`<message> (<code>)` o `<code>` solo) y el bloque DEBE seguir visible. (Origen: E2 R9, spec `devolucion-vehiculo`, [US-11] CA8)

#### Scenario: [US-11] CA8 error al devolver en una estación llena

- **GIVEN** el bloque "Tu préstamo BC-7K3Q" visible tras desbloquear B-001 como en CA3 y `POST /api/prestamos/PRE-T1/devolver` mockeado con estado 409 y cuerpo `{ "code": "ESTACION_LLENA" }`
- **WHEN** el usuario pulsa "Devolver" (con la estación por defecto, "Acceso Camino de Vera")
- **THEN** el bloque contiene un `role="alert"` con el texto exacto "ESTACION_LLENA" y la región "Tu préstamo" sigue visible con el título "Tu préstamo BC-7K3Q"; y, como control, no había ningún `role="alert"` en el bloque antes de pulsar

## Fuera de alcance de esta historia

- Refrescar las listas de estaciones y vehículos tras una acción (se quedan como se cargaron).
- Textos de aviso propios para códigos distintos de `BATERIA_INSUFICIENTE`.
- Aviso cuando falla la red (sin `code`).

## Decisiones ratificadas por el DEV

- CA5: se añade `GET /api/prestamos/en-curso` (excepción consciente a «no hay endpoints nuevos» de la historia; el change cubre API y UI). Anotar en la historia #48.
- El GIVEN de CA6 parte del bloque creado por el desbloqueo (como CA7 y CA8), no solo de «los datos semilla» de la historia.
- El botón "Ficha" por fila de "Lista de vehículos" abre la ficha (el wireframe no define cómo se abre).
- Usuario de demo: opciones u1 a u5 con valor = id, por defecto u1 (así `X-Usuario-Id` siempre se envía).
- "Devolver en" preselecciona la primera estación de la API (CA8 pulsa "Devolver" sin elegir) y no tiene opción vacía (CA6 exige 8 opciones).
