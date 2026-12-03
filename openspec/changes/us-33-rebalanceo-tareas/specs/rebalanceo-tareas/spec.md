## ADDED Requirements

### Requirement: Horario y alcance del proceso de rebalanceo (W1)

Convenciones de la capacidad (origen: CR2, historia [US-33], issue #92): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1, así que 09:00 = `2026-12-01T08:00:00.000Z`); salvo que un escenario diga otra cosa, el estado inicial es el de `seed(db)` de E1 y el reloj marca martes 1-dic-2026 09:00; las tareas se guardan en la tabla `tarea` (design.md) con fechas ISO UTC y se comprueban leyendo esa tabla; «se ejecuta el proceso» significa la llamada del design (`POST /api/rebalanceo/ejecutar`, que responde 200) con el reloj indicado; los ids de las filas extra que inserta el test son los del design.

El sistema DEBE, al ejecutarse el proceso de rebalanceo (`POST /api/rebalanceo/ejecutar`) dentro del horario de servicio `[07:00, 22:00)` en hora de Madrid (07:00 incluida, 22:00 excluida, igual que `dentroDeHorario`), evaluar cada estación activa y generar sus tareas según los requisitos siguientes. Fuera de horario (a las 06:59, a las 22:00 o a las 22:30) el proceso MUST responder 200 y MUST NOT crear ni cancelar ninguna tarea. El proceso MUST NOT generar tareas para una estación con `activa = 0`. (Origen: CR2 W1, [US-33])

#### Scenario: [US-33] CA14 fuera del horario no se genera nada

- **GIVEN** la fila `ST07_2` del design (ST-07 con 2 vehículos presentes B-051 y B-052, ambos reservables) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso con el reloj a las 06:59 (`2026-12-01T05:59:00.000Z`), después a las 22:00 exactas (`2026-12-01T21:00:00.000Z`), después a las 22:30 (`2026-12-01T21:30:00.000Z`), y, como control, una cuarta vez a las 07:00 (`2026-12-01T06:00:00.000Z`) sobre el mismo estado
- **THEN** las cuatro respuestas son 200; tras las tres primeras ejecuciones la tabla `tarea` tiene 0 filas; y tras la cuarta tiene una fila `tipo = "REPONER"`, `estacion_id = "ST-07"`, `estado = "PENDIENTE"` (el control prueba que el proceso existe y que solo el horario impedía las tareas)

#### Scenario: [US-33] CA14b fuera del horario tampoco se cancela nada

- **GIVEN** la fila `ST07_2` del design y el proceso ejecutado a las 09:00 (control: la tabla tiene una `REPONER` de ST-07 `PENDIENTE`), y después `UPDATE vehiculo SET estado = 'DISPONIBLE', estacion_id = 'ST-07' WHERE id IN ('B-053','B-054','B-055')` (ST-07 pasa a 5 reservables)
- **WHEN** se ejecuta el proceso a las 22:30 (`2026-12-01T21:30:00.000Z`) y, como control, de nuevo a las 09:30 (`2026-12-01T08:30:00.000Z`)
- **THEN** la respuesta de las dos ejecuciones es 200; tras la de las 22:30 la `REPONER` de ST-07 sigue `PENDIENTE`; tras la de las 09:30 tiene `estado = "CANCELADA"`

#### Scenario: [US-33] CA15 a las 07:00 el proceso ya se ejecuta

- **GIVEN** la fila `ST07_2` del design y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso con el reloj a las 07:00 (`2026-12-01T06:00:00.000Z`)
- **THEN** la respuesta es 200 y la tabla `tarea` tiene una fila `tipo = "REPONER"`, `estacion_id = "ST-07"`, `estado = "PENDIENTE"` con `creada_en = "2026-12-01T06:00:00.000Z"`

#### Scenario: [US-33] CA16 una estación inactiva no genera tareas

- **GIVEN** el estado semilla, donde ST-09 (capacidad 8, 0 vehículos) tiene `activa = 0`
- **WHEN** se ejecuta el proceso a las 09:00 y, como control, tras `UPDATE estacion SET activa = 1 WHERE id = 'ST-09'` se ejecuta de nuevo a las 09:00
- **THEN** tras la primera ejecución ninguna fila de `tarea` tiene `estacion_id = "ST-09"` (y hay 3 filas `RECARGAR`, prueba de que el proceso corrió); tras la segunda existe una fila `tipo = "REPONER"`, `estacion_id = "ST-09"`, `cantidad = 4`, `prioridad = "ALTA"`

#### Scenario: [US-33] CA16b un patinete con batería baja en una estación inactiva no genera RECARGAR

- **GIVEN** el estado semilla con `UPDATE estacion SET activa = 0 WHERE id = 'ST-08'` (P-019 con batería 10 y P-020 con batería 5, ambos `DISPONIBLE` en ST-08 inactiva; P-018 con batería 19 `DISPONIBLE` en ST-07 activa) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00 y, como control, tras `UPDATE estacion SET activa = 1 WHERE id = 'ST-08'` se ejecuta de nuevo a las 09:00
- **THEN** tras la primera ejecución la tabla `tarea` tiene exactamente 1 fila, `tipo = "RECARGAR"`, `vehiculo_id = "P-018"`, `estacion_id = "ST-07"` (ninguna con `vehiculo_id` P-019 o P-020); tras la segunda tiene 3 filas, y las nuevas son `tipo = "RECARGAR"`, `estado = "PENDIENTE"`, `estacion_id = "ST-08"` con `vehiculo_id` P-019 y P-020

### Requirement: Tarea REPONER por falta de vehículos reservables (W2, W6)

El sistema MUST crear una tarea `REPONER` `PENDIENTE` para una estación activa cuando sus vehículos reservables sean menos del 25 % de su capacidad, comparando con el valor exacto (`reservables × 4 < capacidad`, sin redondear). Son reservables los vehículos con `estacion_id` igual a la estación, `estado = DISPONIBLE` y, en patinetes, `bateria >= 20` (E1 R6, E2 R5); las bicis (`bateria` nula) no tienen umbral de batería. La tarea MUST llevar `cantidad = ⌈capacidad / 2⌉ − reservables`, `prioridad = "ALTA"` si `reservables = 0` y `"MEDIA"` en otro caso, `creada_en` igual al `now` de la ejecución, `vehiculo_id`, `asignada_a` y `hecha_en` nulos. Con `reservables × 4 = capacidad` (25 % exacto) MUST NOT crearse. El cálculo se expresa en la función pura `evaluarReponer(capacidad, reservables)`. (Origen: CR2 W2, W6, ejemplo 1, [US-33])

#### Scenario: [US-33] CA1 REPONER con prioridad MEDIA

- **GIVEN** la fila `ST07_2` del design (ST-07, capacidad 12, con B-051 y B-052 presentes y reservables) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene una fila `tipo = "REPONER"`, `estacion_id = "ST-07"`, `estado = "PENDIENTE"`, `cantidad = 4`, `prioridad = "MEDIA"`, `creada_en = "2026-12-01T08:00:00.000Z"`, `vehiculo_id`, `asignada_a` y `hecha_en` nulos; y es la única `REPONER` de la tabla

#### Scenario: [US-33] CA1b cálculo puro de REPONER

- **GIVEN** la función `evaluarReponer`
- **WHEN** se llama con `(12, 2)` y con `(12, 0)`
- **THEN** devuelve `{ cantidad: 4, prioridad: "MEDIA" }` y `{ cantidad: 6, prioridad: "ALTA" }` respectivamente

#### Scenario: [US-33] CA2 REPONER con prioridad ALTA sin reservables

- **GIVEN** la fila `ST07_0` del design (ST-07 sin ningún vehículo reservable: B-051 a B-055 `EN_USO` y P-018 en ST-04) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene una fila `tipo = "REPONER"`, `estacion_id = "ST-07"` con `cantidad = 6` y `prioridad = "ALTA"`

#### Scenario: [US-33] CA3 exactamente el 25 % no genera REPONER

- **GIVEN** la fila `ST07_3` del design (ST-07, capacidad 12, con 3 reservables: B-051, B-052 y B-053) y, de la semilla, ST-08 con 4 reservables de capacidad 16 (B-056 a B-059; B-060 está `AVERIADO` y P-019 y P-020 tienen batería < 20)
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la respuesta es 200, ninguna fila de `tarea` es `REPONER` y la tabla tiene exactamente 3 filas, todas `RECARGAR` (P-018, P-019 y P-020; prueba de que el proceso corrió)

#### Scenario: [US-33] CA3b el 25 % exacto en la función pura

- **GIVEN** la función `evaluarReponer`
- **WHEN** se llama con `(12, 3)` y con `(16, 4)`
- **THEN** ambas devuelven `null`

#### Scenario: [US-33] CA4 la comparación del 25 % usa el valor exacto

- **GIVEN** la fila `ST02_3` del design (ST-02, capacidad 14, con 3 reservables: P-005, P-006 y P-007; 3 × 4 = 12 < 14) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene una fila `tipo = "REPONER"`, `estacion_id = "ST-02"`, `cantidad = 4` (⌈7⌉ − 3) y `prioridad = "MEDIA"`; y ninguna fila `REPONER` tiene `estacion_id = "ST-07"`

#### Scenario: [US-33] CA4b el valor exacto en la función pura

- **GIVEN** la función `evaluarReponer`
- **WHEN** se llama con `(14, 3)` y con `(14, 4)`
- **THEN** devuelve `{ cantidad: 4, prioridad: "MEDIA" }` y `null` respectivamente (4 × 4 = 16 ≥ 14)

### Requirement: Tarea RETIRAR por falta de docks libres (W3, W6)

El sistema MUST crear una tarea `RETIRAR` `PENDIENTE` para una estación activa cuando sus `docksLibres` (los de `calcularDisponibilidad`, `estaciones-disponibilidad`) sean menos del 10 % de su capacidad, con el valor exacto (`docksLibres × 10 < capacidad`). La tarea MUST llevar `cantidad = ⌈capacidad / 4⌉ − docksLibres` y `prioridad = "ALTA"` si `docksLibres = 0` y `"MEDIA"` en otro caso. Con `docksLibres × 10 ≥ capacidad` MUST NOT crearse. El cálculo se expresa en la función pura `evaluarRetirar(capacidad, docksLibres)`. (Origen: CR2 W3, W6, ejemplo 2, [US-33])

#### Scenario: [US-33] CA5 RETIRAR con prioridad MEDIA

- **GIVEN** la fila `ST02_13` del design (ST-02, capacidad 14, con 13 vehículos presentes y 1 dock libre; 1 × 10 = 10 < 14) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene una fila `tipo = "RETIRAR"`, `estacion_id = "ST-02"`, `estado = "PENDIENTE"`, `cantidad = 3` y `prioridad = "MEDIA"`

#### Scenario: [US-33] CA6 RETIRAR con prioridad ALTA sin docks libres

- **GIVEN** la fila `ST02_14` del design (ST-02 con 14 vehículos presentes y 0 docks libres) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene una fila `tipo = "RETIRAR"`, `estacion_id = "ST-02"` con `cantidad = 4` y `prioridad = "ALTA"`

#### Scenario: [US-33] CA6b cálculo puro de RETIRAR

- **GIVEN** la función `evaluarRetirar`
- **WHEN** se llama con `(14, 1)`, `(14, 0)`, `(16, 2)` y `(10, 1)`
- **THEN** devuelve `{ cantidad: 3, prioridad: "MEDIA" }`, `{ cantidad: 4, prioridad: "ALTA" }`, `null` y `null` respectivamente (1 × 10 = 10, no menor que 10)

#### Scenario: [US-33] CA7 con docksLibres en el umbral no genera RETIRAR

- **GIVEN** el estado semilla (ST-01: capacidad 16, 2 docks libres; 2 × 10 = 20 ≥ 16) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la respuesta es 200, ninguna fila de `tarea` tiene `tipo = "RETIRAR"` y la tabla tiene exactamente 3 filas `RECARGAR` (prueba de que el proceso corrió)

### Requirement: Tareas RECOGER y RECARGAR por vehículo (W4, W6)

El sistema MUST crear una tarea `RECOGER` `PENDIENTE` con `prioridad = "BAJA"`, `vehiculo_id` del vehículo y `estacion_id` nulo por cada vehículo con `estado = FUERA_DE_ESTACION` (CR1), con `cantidad` nula. El sistema MUST crear una tarea `RECARGAR` `PENDIENTE` con `prioridad = "BAJA"`, `vehiculo_id` del patinete, `estacion_id` igual a la estación donde está el patinete y `cantidad` nula por cada patinete con `estado = DISPONIBLE` en una estación activa y `bateria < 20` (comparación estricta: 20 no la genera). La condición de batería se expresa en la función pura `necesitaRecarga(bateria)`. (Origen: CR2 W4, W6, ejemplo 4, [US-33])

#### Scenario: [US-33] CA8 RECOGER por cada vehículo fuera de estación

- **GIVEN** la fila `FUERA_P17_P18` del design (P-017 y P-018 `FUERA_DE_ESTACION` en `Z-01`, `estacion_id` nulo) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene exactamente 2 filas `tipo = "RECOGER"`, ambas `estado = "PENDIENTE"`, `estacion_id` nulo, `cantidad` nula y `prioridad = "BAJA"`, una con `vehiculo_id = "P-017"` y otra con `vehiculo_id = "P-018"`; y ninguna `RECOGER` tiene otro `vehiculo_id`

#### Scenario: [US-33] CA9 RECARGAR solo bajo el 20 %

- **GIVEN** el estado semilla (P-017 con 20 %, P-018 con 19 %, P-019 con 10 %, P-020 con 5 %, los cuatro `DISPONIBLE` en estación) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene exactamente 3 filas, todas `tipo = "RECARGAR"`, `estado = "PENDIENTE"`, `prioridad = "BAJA"` y `cantidad` nula, con `vehiculo_id` P-018 (`estacion_id = "ST-07"`), P-019 (`estacion_id = "ST-08"`) y P-020 (`estacion_id = "ST-08"`); ninguna tiene `vehiculo_id = "P-017"` y no hay filas de otro tipo

#### Scenario: [US-33] CA9b condición de batería en la función pura

- **GIVEN** la función `necesitaRecarga`
- **WHEN** se llama con `20`, `19`, `0` y `100`
- **THEN** devuelve `false`, `true`, `true` y `false` respectivamente

#### Scenario: [US-33] CA10 RECARGAR solo para patinetes DISPONIBLES en estación

- **GIVEN** la fila `RECARGA_NO_DISP` del design (P-019 `RESERVADO` en ST-08 y P-020 `EN_USO` con `estacion_id` nulo, ambos con batería 10 y 5) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene exactamente una fila `tipo = "RECARGAR"` con `vehiculo_id = "P-018"`, y ninguna con `vehiculo_id` P-019 o P-020

### Requirement: Idempotencia del proceso (W5)

El sistema MUST NOT crear una tarea cuando ya existe otra abierta (`estado` `PENDIENTE` o `ASIGNADA`) del mismo `tipo` para la misma estación (`REPONER`, `RETIRAR`) o el mismo vehículo (`RECOGER`, `RECARGAR`). Una tarea `HECHA` (o `CANCELADA`) NO cuenta como abierta: si la condición se cumple, MUST crearse una nueva. (Origen: CR2 W5, ejemplo 3, [US-33])

#### Scenario: [US-33] CA11 ejecutar dos veces no duplica tareas

- **GIVEN** la fila `ST07_2` del design (ST-07 con 2 reservables) sobre el resto de la semilla y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00 y de nuevo a las 09:00
- **THEN** tras la primera ejecución la tabla `tarea` tiene 4 filas (una `REPONER` de ST-07 y una `RECARGAR` de P-018, P-019 y P-020); tras la segunda sigue teniendo esas 4 filas: una sola `REPONER` de ST-07 y una sola `RECARGAR` por cada uno de los tres patinetes

#### Scenario: [US-33] CA12 una tarea ASIGNADA también impide duplicar

- **GIVEN** la fila `ST07_2` del design y la fila `TAREA_REPONER_ASIGNADA` (T-901, `REPONER` de ST-07 `ASIGNADA` a u4)
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene exactamente una fila `REPONER` (T-901, sin cambios) y, como control, 3 filas `RECARGAR` `PENDIENTE` (P-018, P-019 y P-020)

#### Scenario: [US-33] CA13 una tarea HECHA no impide crear otra

- **GIVEN** la fila `ST07_2` del design y la fila `TAREA_REPONER_HECHA` (T-901, `REPONER` de ST-07 `HECHA`)
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene 2 filas `REPONER` de ST-07: T-901 con `estado = "HECHA"` sin cambios y una nueva con `estado = "PENDIENTE"`, `cantidad = 4`, `prioridad = "MEDIA"` y `creada_en = "2026-12-01T08:00:00.000Z"`

#### Scenario: [US-33] CA22 ejecutar dos veces no duplica la RETIRAR de una estación

- **GIVEN** la fila `ST02_14` del design (ST-02 con 14 vehículos y 0 docks libres) y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00 y de nuevo a las 09:00
- **THEN** tras la primera ejecución la tabla `tarea` tiene 4 filas (una `RETIRAR` de ST-02 con `cantidad = 4`, `prioridad = "ALTA"`, `estado = "PENDIENTE"`, y 3 `RECARGAR`); tras la segunda sigue teniendo esas mismas 4 filas: una sola `RETIRAR` de ST-02

#### Scenario: [US-33] CA23 una RETIRAR ASIGNADA impide crear otra para la misma estación

- **GIVEN** la fila `ST02_14` del design y la fila `TAREA_RETIRAR_ASIGNADA` (T-902, `RETIRAR` de ST-02 `ASIGNADA` a u4)
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene exactamente una fila `RETIRAR` (T-902, con `estado = "ASIGNADA"` y `asignada_a = "u4"`, sin cambios) y, como control, 3 filas `RECARGAR` `PENDIENTE` (P-018, P-019 y P-020)

#### Scenario: [US-33] CA24 ejecutar dos veces no duplica la RECOGER de un vehículo

- **GIVEN** la fila `FUERA_P17_P18` del design y la tabla `tarea` vacía
- **WHEN** se ejecuta el proceso a las 09:00 y de nuevo a las 09:00
- **THEN** tras la primera ejecución la tabla `tarea` tiene 4 filas (una `RECOGER` de P-017, una `RECOGER` de P-018 y una `RECARGAR` de P-019 y de P-020); tras la segunda sigue teniendo esas mismas 4 filas: exactamente una `RECOGER` por cada uno de P-017 y P-018

#### Scenario: [US-33] CA25 una RECOGER ASIGNADA impide crear otra para el mismo vehículo

- **GIVEN** la fila `FUERA_P17_P18` del design y la fila `TAREA_RECOGER_ASIGNADA` (T-903, `RECOGER` de P-017 `ASIGNADA` a u4)
- **WHEN** se ejecuta el proceso a las 09:00
- **THEN** la tabla `tarea` tiene exactamente 2 filas `RECOGER`: T-903 (`vehiculo_id = "P-017"`, `estado = "ASIGNADA"`, sin cambios) y una nueva con `vehiculo_id = "P-018"`, `estado = "PENDIENTE"`, `prioridad = "BAJA"`; ninguna otra `RECOGER` de P-017

### Requirement: Cancelación de tareas pendientes sin condición (W10)

El sistema DEBE, al volver a ejecutarse el proceso dentro del horario, pasar a `CANCELADA` toda tarea `PENDIENTE` de tipo `REPONER` cuya estación ya no cumpla la condición de `REPONER` y toda tarea `PENDIENTE` de tipo `RECARGAR` cuyo patinete ya tenga batería ≥ 20. MUST pasar también a `CANCELADA`, en la siguiente ejecución dentro del horario, toda tarea `PENDIENTE` de tipo `REPONER` o `RECARGAR` cuya estación (`estacion_id`) haya pasado a `activa = 0`. MUST NOT modificar las tareas `ASIGNADA` aunque su condición ya no se cumpla. Una `REPONER` `PENDIENTE` que sigue cumpliendo la condición MUST NOT cambiar de `prioridad` ni de `cantidad`: solo se cancela, no se recalcula. Alcance explícito: W10 para `RETIRAR` y `RECOGER` queda fuera de esta historia (no se especifica ni se verifica). (Origen: CR2 W10, ejemplo 8, [US-33])

#### Scenario: [US-33] CA18 la condición ya no se cumple, la PENDIENTE se cancela

- **GIVEN** la fila `ST07_2` del design y el proceso ejecutado a las 09:00 (control: la tabla tiene una `REPONER` de ST-07 `PENDIENTE`), y después `UPDATE vehiculo SET estado = 'DISPONIBLE', estacion_id = 'ST-07' WHERE id IN ('B-053','B-054','B-055')` (ST-07 pasa a 5 reservables; 5 × 4 = 20 ≥ 12)
- **WHEN** se ejecuta de nuevo el proceso a las 09:30 (`2026-12-01T08:30:00.000Z`)
- **THEN** la `REPONER` de ST-07 tiene `estado = "CANCELADA"` y `hecha_en` nulo; las `RECARGAR` de P-018, P-019 y P-020 siguen `PENDIENTE` (la cancelación solo afecta a la tarea sin condición)

#### Scenario: [US-33] CA18b una PENDIENTE que sigue vigente no se recalcula

- **GIVEN** la fila `ST07_2` del design y el proceso ejecutado a las 09:00 (control: una `REPONER` de ST-07 `PENDIENTE` con `cantidad = 4` y `prioridad = "MEDIA"`), y después `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-051','B-052')` (ST-07 pasa a 0 reservables)
- **WHEN** se ejecuta de nuevo el proceso a las 09:30 (`2026-12-01T08:30:00.000Z`)
- **THEN** la tabla `tarea` tiene una sola `REPONER` de ST-07, con `estado = "PENDIENTE"`, `cantidad = 4`, `prioridad = "MEDIA"` y `creada_en = "2026-12-01T08:00:00.000Z"` (con 0 reservables una tarea nueva sería `cantidad = 6`, `ALTA`)

#### Scenario: [US-33] CA21 las PENDIENTE de una estación inactiva se cancelan

- **GIVEN** la fila `ST07_2` del design y el proceso ejecutado a las 09:00 (control: una `REPONER` de ST-07 `PENDIENTE` y `RECARGAR` `PENDIENTE` de P-018 (`estacion_id` ST-04), P-019 y P-020 (`estacion_id` ST-08)), y después `UPDATE estacion SET activa = 0 WHERE id IN ('ST-07','ST-08')`
- **WHEN** se ejecuta de nuevo el proceso a las 09:30 (`2026-12-01T08:30:00.000Z`)
- **THEN** la `REPONER` de ST-07 y las `RECARGAR` de P-019 y P-020 tienen `estado = "CANCELADA"`; la `RECARGAR` de P-018 (estación ST-04, activa) sigue `PENDIENTE`; y la tabla no tiene ninguna fila nueva (4 filas en total)

#### Scenario: [US-33] CA19 las tareas ASIGNADA no se tocan

- **GIVEN** el estado semilla (ST-07 con 5 reservables, por encima del 25 %) y la fila `TAREA_REPONER_ASIGNADA` (T-901, `REPONER` de ST-07 `ASIGNADA` a u4)
- **WHEN** se ejecuta el proceso a las 09:30
- **THEN** T-901 sigue con `estado = "ASIGNADA"`, `asignada_a = "u4"` y `hecha_en` nulo; y, como control, la tabla tiene 3 filas `RECARGAR` `PENDIENTE` (el proceso corrió)

#### Scenario: [US-33] CA20 una RECARGAR PENDIENTE se cancela si el patinete ya tiene 20 % o más

- **GIVEN** el estado semilla y el proceso ejecutado a las 09:00 (control: 3 filas `RECARGAR` `PENDIENTE` de P-018, P-019 y P-020), y después `UPDATE vehiculo SET bateria = 20 WHERE id = 'P-018'`
- **WHEN** se ejecuta de nuevo el proceso a las 09:30
- **THEN** la `RECARGAR` de P-018 tiene `estado = "CANCELADA"`; las de P-019 y P-020 siguen `PENDIENTE`

### Requirement: Orden de la cola de tareas (W6)

El sistema MUST ordenar la cola de tareas por `prioridad` (`ALTA`, luego `MEDIA`, luego `BAJA`) y, dentro de la misma prioridad, por `creadaEn` ascendente (la más antigua primero) y, con la misma `creadaEn`, por `id` ascendente. El orden se expresa en la función pura `ordenarCola(tareas)`, que no filtra por `estado`. El sistema DEBE exponer la cola en `GET /api/tareas` con la cabecera `X-Usuario-Id`: para `OPERARIO` y `GESTOR` responde 200 con las tareas `PENDIENTE` y `ASIGNADA` en el orden de `ordenarCola`; para `USUARIO` responde 409 `ROL_NO_AUTORIZADO`. (Origen: CR2 W6, [US-33])

#### Scenario: [US-33] CA17 la cola se ordena por prioridad y por antigüedad

- **GIVEN** las tareas `[T-A RECARGAR P-018 BAJA creadaEn 2026-12-01T07:30:00.000Z, T-B RECARGAR P-020 BAJA creadaEn 2026-12-01T07:00:00.000Z, T-C RETIRAR ST-02 MEDIA creadaEn 2026-12-01T08:00:00.000Z, T-D REPONER ST-07 ALTA creadaEn 2026-12-01T08:00:00.000Z]`, en ese orden de entrada
- **WHEN** se llama a `ordenarCola(tareas)`
- **THEN** devuelve los ids en el orden `['T-D', 'T-C', 'T-B', 'T-A']` (ALTA, MEDIA y luego BAJA; entre las BAJA, la de las 08:00 de Madrid antes que la de las 08:30) y no modifica el array recibido

#### Scenario: [US-33] CA17b desempate por id con la misma prioridad y antigüedad

- **GIVEN** las tareas `[T-E RETIRAR ST-03 MEDIA creadaEn 2026-12-01T08:00:00.000Z, T-C RETIRAR ST-02 MEDIA creadaEn 2026-12-01T08:00:00.000Z]`, en ese orden de entrada
- **WHEN** se llama a `ordenarCola(tareas)`
- **THEN** devuelve los ids en el orden `['T-C', 'T-E']`

#### Scenario: [US-33] CA17c la cola por la API según el rol

- **GIVEN** las filas T-A a T-D del design (`tarea`, estado `PENDIENTE`) más T-F (estado `HECHA`), y los usuarios de la semilla u4 (`OPERARIO`), u5 (`GESTOR`) y u1 (`USUARIO`)
- **WHEN** se hace `GET /api/tareas` con `X-Usuario-Id: u4`, después con `X-Usuario-Id: u5` y después con `X-Usuario-Id: u1`
- **THEN** las dos primeras responden 200 con los `id` en el orden `T-D`, `T-C`, `T-B`, `T-A` (sin T-F); la tercera responde 409 con `{ "code": "ROL_NO_AUTORIZADO" }` y `message` no vacío

