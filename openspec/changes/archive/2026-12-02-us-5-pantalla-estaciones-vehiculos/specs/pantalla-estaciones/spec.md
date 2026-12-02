## ADDED Requirements

### Requirement: Lista de estaciones con cifras

Al abrir la pantalla (`<App />`) DEBE llamar a `GET /api/estaciones` y mostrar una fila por cada estación devuelta (la API ya excluye las inactivas), dentro de la lista con nombre accesible "Estaciones". Cada fila DEBE mostrar el nombre, "Bicis <n>", "Patinetes <n>", "Docks libres <n>", el semáforo como texto y un botón "Ver". Los nombres de elementos y el JSON están en `design.md`. (Origen: E1 R1, R3, [US-5], datos de [US-1])

#### Scenario: [US-5] CA1 lista de estaciones con cifras

- **GIVEN** `GET /api/estaciones` devuelve, entre las 8 estaciones de la semilla, "Ágora" (`ST-01`) con `bicisDisponibles` = 10, `patinetesDisponibles` = 4, `docksLibres` = 2 y `semaforo` = "NORMAL"
- **WHEN** el usuario abre la pantalla
- **THEN** la fila "Ágora" contiene los textos "Bicis 10", "Patinetes 4", "Docks libres 2" y "NORMAL"
- **AND** la fila contiene un botón de nombre "Ver"

#### Scenario: [US-5] CA2 solo estaciones activas en la lista

- **GIVEN** `GET /api/estaciones` devuelve las 8 estaciones activas de la semilla (sin "ST-09", "Cubos (en obras)")
- **WHEN** el usuario abre la pantalla
- **THEN** la lista "Estaciones" tiene 8 filas, hay 8 botones "Ver" en ella y ninguna fila contiene "Cubos (en obras)"

### Requirement: Semáforo de estación

Cada fila DEBE mostrar el valor de `semaforo` como texto ("LLENA", "VACIA" o "NORMAL") junto a un indicador de color: un elemento con `data-testid="semaforo-indicador"` y `data-semaforo` igual a ese valor. El color concreto lo da el CSS y no se verifica. (Origen: E1 R4, [US-5], datos de [US-1])

#### Scenario: [US-5] CA3 semáforo de estación

- **GIVEN** `GET /api/estaciones` devuelve "Estación Llena" (`ST-T1`, `semaforo` = "LLENA") y "Estación Vacía" (`ST-T2`, `semaforo` = "VACIA"), con las demás cifras del ejemplo de `design.md`
- **WHEN** el usuario abre la pantalla
- **THEN** la fila "Estación Llena" contiene el texto "LLENA" y un `semaforo-indicador` con `data-semaforo` = "LLENA"
- **AND** la fila "Estación Vacía" contiene el texto "VACIA" y un `semaforo-indicador` con `data-semaforo` = "VACIA"

### Requirement: Controles de filtro

La pantalla DEBE mostrar, con estos labels exactos, el selector "Tipo" (opciones "Todos", "BICI", "PATINETE"), el selector "Estación" (opción "Todas" y una opción por cada estación de `GET /api/estaciones`, con el nombre como texto), el campo numérico "Batería ≥" (vacío por defecto) y la casilla "Solo disponibles" (desmarcada por defecto). (Origen: E1 R5, [US-5], datos de [US-1] y [US-3])

#### Scenario: [US-5] CA4 controles de filtro

- **GIVEN** `GET /api/estaciones` devuelve las 8 estaciones activas de la semilla
- **WHEN** el usuario abre la pantalla
- **THEN** el selector "Tipo" tiene exactamente las opciones "Todos", "BICI", "PATINETE"
- **AND** el selector "Estación" tiene 9 opciones: "Todas" y los 8 nombres "Acceso Camino de Vera", "Ágora", "Área Deportiva", "Biblioteca General", "CPI", "ETSA", "ETSID", "ETSINF"
- **AND** el campo "Batería ≥" está vacío y la casilla "Solo disponibles" está desmarcada

### Requirement: Lista de vehículos filtrable

Bajo la lista de estaciones DEBE haber una sección con el título "Vehículos" y una lista con nombre accesible "Lista de vehículos". Al abrir la pantalla DEBE llamar a `GET /api/vehiculos` sin parámetros. Al cambiar cualquier filtro DEBE volver a llamar a `GET /api/vehiculos` con los filtros activos como parámetros y mostrar una fila por cada vehículo devuelto. Los parámetros se envían en el orden `tipo`, `estacionId`, `soloDisponibles`, `bateriaMin`; un filtro en su valor por defecto ("Todos", "Todas", casilla desmarcada, campo vacío) NO se envía. "Solo disponibles" marcada envía `soloDisponibles=true`. Cada fila muestra el `id` del vehículo. (Origen: E1 R5, R7, [US-5], datos de [US-3])

#### Scenario: [US-5] CA5 filtrar por tipo y batería

- **GIVEN** los datos semilla servidos por el mock de `fetch` de `design.md`
- **WHEN** el usuario elige Tipo "PATINETE" y escribe 20 en "Batería ≥"
- **THEN** la última petición a `/api/vehiculos` es exactamente `GET /api/vehiculos?tipo=PATINETE&bateriaMin=20`
- **AND** la lista "Lista de vehículos" tiene 17 filas, con los ids P-001 a P-017 en ese orden, y no aparecen P-018, P-019 ni P-020

#### Scenario: [US-5] CA6 filtrar por estación y solo disponibles

- **GIVEN** los datos semilla (B-060 `AVERIADO` en "ST-08") servidos por el mock de `fetch`
- **WHEN** el usuario elige la estación "Acceso Camino de Vera" y marca "Solo disponibles"
- **THEN** la última petición a `/api/vehiculos` es exactamente `GET /api/vehiculos?estacionId=ST-08&soloDisponibles=true`
- **AND** la lista "Lista de vehículos" tiene 6 filas (B-056, B-057, B-058, B-059, P-019, P-020) y no aparece B-060

### Requirement: Ficha de estación

Al pulsar "Ver" en una fila DEBE llamar a `GET /api/estaciones/<id>` y mostrar una sección con nombre accesible "Ficha de estación" con el título "Ficha: <nombre>", "Bicis <n>", "Patinetes <n>", "Docks libres <n>" y la lista "Vehículos de la ficha" con una fila por vehículo en el orden recibido, cada una con su id. (Origen: E1 R2, R7, [US-5], datos de [US-2])

#### Scenario: [US-5] CA7 botón Ver muestra la ficha

- **GIVEN** los datos semilla; `GET /api/estaciones/ST-08` devuelve `bicisDisponibles` = 4, `patinetesDisponibles` = 2, `docksLibres` = 9 y `vehiculos` B-056, B-057, B-058, B-059, B-060, P-019, P-020
- **WHEN** el usuario pulsa "Ver" en la fila "Acceso Camino de Vera"
- **THEN** se hace `GET /api/estaciones/ST-08`
- **AND** la sección "Ficha de estación" contiene "Ficha: Acceso Camino de Vera", "Bicis 4", "Patinetes 2" y "Docks libres 9"
- **AND** la lista "Vehículos de la ficha" tiene 7 filas con los ids B-056, B-057, B-058, B-059, B-060, P-019, P-020 en ese orden
- **AND** antes de pulsar "Ver" la sección "Ficha de estación" no existe (control)

### Requirement: Marca de batería baja

Cada fila de patinete de "Lista de vehículos" cuyo `marca` sea "batería baja" DEBE mostrar el texto "batería baja"; si `marca` es `null` NO lo muestra. La marca se muestra aunque `reservable` sea `false`: el vehículo no se oculta. La ficha no muestra marca (su API no la devuelve). (Origen: E1 R6, [US-5], datos de [US-4])

#### Scenario: [US-5] CA8 marca batería baja

- **GIVEN** los datos semilla (P-018 con batería 19 en "ST-07"/CPI; P-017 con batería 20 en "ST-06"/Área Deportiva) servidos por el mock de `fetch`
- **WHEN** el usuario elige Tipo "PATINETE" y la estación "CPI"
- **THEN** la petición es `GET /api/vehiculos?tipo=PATINETE&estacionId=ST-07` y la lista tiene una fila, P-018, que contiene el texto "batería baja"
- **WHEN** el usuario cambia la estación a "Área Deportiva"
- **THEN** la petición es `GET /api/vehiculos?tipo=PATINETE&estacionId=ST-06`, la lista tiene 3 filas (P-015, P-016, P-017) y la fila P-017 no contiene el texto "batería baja"

#### Scenario: [US-5] CA9 patinete con batería baja visible aunque no reservable

- **GIVEN** los datos semilla (P-020 con batería 5) servidos por el mock de `fetch`
- **WHEN** el usuario elige Tipo "PATINETE" y deja "Batería ≥" vacío
- **THEN** la petición es exactamente `GET /api/vehiculos?tipo=PATINETE` y la lista tiene 20 filas
- **AND** la fila P-020 contiene el texto "batería baja"
- **AND** la fila P-001 (batería 100) no contiene "batería baja" (control)

### Requirement: Error al cargar estaciones

Si `GET /api/estaciones` falla (el `fetch` rechaza o la respuesta no es 200), la pantalla DEBE mostrar `<p role="alert">No se pudieron cargar las estaciones</p>` y NO DEBE lanzar ningún error no capturado. En ese caso la lista "Estaciones" no tiene filas. (Origen: [US-5] CA10; no es un error de negocio de la épica, no lleva `code`)

#### Scenario: [US-5] CA10 error al cargar estaciones

- **GIVEN** `fetch` rechaza con `new TypeError('Failed to fetch')` en toda llamada (o, en un segundo caso, `GET /api/estaciones` responde `{ ok: false, status: 500 }`)
- **WHEN** el usuario abre la pantalla (`render(<App />)`)
- **THEN** aparece un elemento con `role="alert"` cuyo texto es exactamente "No se pudieron cargar las estaciones"
- **AND** no hay botones "Ver" y el título "BiciCampus" sigue visible
- **AND** con el mock de la semilla (control) no existe ningún `role="alert"`

## Fuera de alcance de esta historia

Los filtros no modifican la lista de estaciones y cada fila de vehículo muestra además `tipo`, `estado` y "Batería <n> %" (detalle en `design.md`, sin criterio que lo verifique). Selector "Usuario" de la cabecera (otras épicas); orden de las filas (se respeta el de la API, ya verificado en US-1 y US-3); estados de carga; errores de `GET /api/vehiculos` y de `GET /api/estaciones/:id` (solo se exige que no rompan la pantalla; sin mensaje); valores de "Batería ≥" fuera de 0-100 (la API responde 422 `VALIDATION_ERROR`, ningún CA lo cubre); ficha de una estación inactiva (404; la UI solo ofrece "Ver" para estaciones listadas).
