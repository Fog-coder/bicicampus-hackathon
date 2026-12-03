# Historias de CR2 · Rebalanceo y tareas del operario

Cambio de requisitos: CR2 (`docs/epicas/CR2.md`, publicado el día 2 a las 18:15). Cruza E1 (estaciones y flota), E2 (reservas, préstamos y reservable), E4 (panel) y CR1 (`FUERA_DE_ESTACION` y recogida C7). Roles (E0): `OPERARIO` toma y completa tareas (u4 Pau), `GESTOR` consulta el panel (u5), `USUARIO` (u1) no gestiona tareas.

Numeración: continúa tras US-32 (E4, issue #81, el último en `docs/trabajo/`). No se ha podido ejecutar `gh issue list` desde este agente: la numeración se ha comprobado contra los ficheros de historias y `.claude/memory/decisiones.md`. Quien publique debe confirmarla con `gh issue list --label historia --state all --limit 100`.

Salvo que se diga otra cosa, el reloj está fijado en **martes 1-dic-2026, 09:00 (Europe/Madrid)** (el del ejemplo de CR2) con el estado semilla de E1. Rutas bajo `/api`; el usuario de demo se identifica con `X-Usuario-Id` (decisión US-6). Errores de negocio 409 o 422 con `{ code, message }`. Los criterios no fijan las rutas de las tareas (CR2 no las define): las fija la spec, como en E4.

Datos semilla relevantes (E1): `reservable` = `DISPONIBLE` y, en patinetes, batería >= 20 (E1 R6, E2 R5). Capacidades: ST-01 16, ST-02 14, ST-04 12, ST-07 12, ST-08 16. Con la semilla ninguna estación cumple `REPONER` ni `RETIRAR` (ST-08 tiene 4 reservables de 16, justo el 25 %) y los patinetes en estación con batería < 20 son P-018 (19), P-019 (10) y P-020 (5); P-017 (20) no.

## Resumen de cambios sobre lo existente

| Historia | Tipo | Issue / spec afectada |
|---|---|---|
| US-33 Generar y priorizar tareas con el proceso de rebalanceo (W1-W6, W10) | **nueva** | Spec nueva (p. ej. `rebalanceo-tareas`) con `create-spec`. Reutiliza `reservable` (`busqueda-vehiculos`, US-4/US-14/US-15) y `docksLibres` (`estaciones-disponibilidad`): no los modifica. |
| US-34 Tomar y completar tareas (W7-W9) | **nueva** | Spec nueva (p. ej. `tareas-operario`). Reutiliza la función pura `validarRecogida` de `recogida-vehiculo` (US-17, issue #59): no cambia su spec salvo que se extraiga a un módulo común (entonces, `modify-spec` sobre `recogida-vehiculo`). |
| US-35 Añadir KPI de tareas al panel (W11) | **modifica US-32** (issue #81) | Spec `panel-flota` de US-32: **todavía no existe en `openspec/specs/`** (US-29 a US-32 no están implementadas). Si US-32 se implementa antes, `modify-spec` (ADDED); si no, se añaden estos CA a su change. |
| US-36 Ver y gestionar mis tareas desde la pantalla | **nueva** (UI) | Spec nueva de pantalla (`implement-web`); depende de US-33 y US-34. |

Orden de construcción: US-33 -> US-34 -> US-36; US-35 después de US-33 y US-34 (y de US-32 o junto con ella).

## [US-33] Generar y priorizar tareas con el proceso de rebalanceo

Épica: CR2 · **nueva**
Como OPERARIO quiero que el sistema genere una cola de tareas ordenada por urgencia para saber qué estaciones y vehículos atender primero.

Todo es código nuevo: ninguno de estos criterios se cumple hoy, todos pueden fallar antes del código. Los datos extra que no están en la semilla los prepara el test (p. ej. dejar ST-07 con 2 vehículos presentes).

CA1
Escenario: REPONER con prioridad MEDIA (W2, W6, ejemplo 1)
  Dado que ST-07 (capacidad 12) tiene 2 vehículos presentes, ambos reservables
  Cuando se ejecuta el proceso de rebalanceo a las 09:00
  Entonces existe una tarea `REPONER` `PENDIENTE` con `estacionId` "ST-07", `cantidad` = 4 (⌈6⌉ − 2), `prioridad` "MEDIA", `creadaEn` a las 09:00 del 1-dic-2026 y sin `vehiculoId`

CA2
Escenario: REPONER con prioridad ALTA sin reservables (W2, W6, ejemplo 1)
  Dado que ST-07 tiene 0 vehículos reservables
  Cuando se ejecuta el proceso
  Entonces la tarea `REPONER` de ST-07 tiene `cantidad` = 6 y `prioridad` "ALTA"

CA3
Escenario: exactamente el 25 % no genera REPONER (W2)
  Dado que ST-07 (capacidad 12) tiene 3 reservables (25 % exacto) y, con la semilla, ST-08 tiene 4 reservables de 16 (25 % exacto)
  Cuando se ejecuta el proceso
  Entonces no se crea ninguna tarea `REPONER` para ST-07 ni para ST-08

CA4
Escenario: la comparación del 25 % usa el valor exacto (W2)
  Dado que ST-02 (capacidad 14, 25 % = 3,5) tiene 3 reservables
  Cuando se ejecuta el proceso
  Entonces se crea una tarea `REPONER` de ST-02 con `cantidad` = 4 (⌈7⌉ − 3) y `prioridad` "MEDIA"

CA5
Escenario: RETIRAR con prioridad MEDIA (W3, W6, ejemplo 2)
  Dado que ST-02 (capacidad 14) tiene 13 vehículos presentes, es decir, 1 dock libre (10 % × 14 = 1,4)
  Cuando se ejecuta el proceso
  Entonces existe una tarea `RETIRAR` `PENDIENTE` de ST-02 con `cantidad` = 3 (⌈3,5⌉ − 1) y `prioridad` "MEDIA"

CA6
Escenario: RETIRAR con prioridad ALTA sin docks libres (W3, W6)
  Dado que ST-02 tiene 14 vehículos presentes (0 docks libres)
  Cuando se ejecuta el proceso
  Entonces la tarea `RETIRAR` de ST-02 tiene `cantidad` = 4 (⌈3,5⌉ − 0) y `prioridad` "ALTA"

CA7
Escenario: con docksLibres en el umbral no genera RETIRAR (W3)
  Dado el estado semilla (ST-01: capacidad 16, 2 docks libres; 10 % × 16 = 1,6)
  Cuando se ejecuta el proceso
  Entonces no se crea ninguna tarea `RETIRAR` para ST-01

CA8
Escenario: RECOGER por cada vehículo fuera de estación (W4)
  Dado que P-017 y P-018 están `FUERA_DE_ESTACION` en `Z-01`
  Cuando se ejecuta el proceso
  Entonces existen dos tareas `RECOGER` `PENDIENTE`, una con `vehiculoId` "P-017" y otra con "P-018", ambas con `estacionId` `null` y `prioridad` "BAJA"

CA9
Escenario: RECARGAR solo bajo el 20 % (W4, ejemplo 4)
  Dado el estado semilla (P-017 con 20 %, P-018 con 19 %, P-019 con 10 %, P-020 con 5 %)
  Cuando se ejecuta el proceso
  Entonces se crean exactamente 3 tareas `RECARGAR` `PENDIENTE` con `prioridad` "BAJA", para P-018, P-019 y P-020, y ninguna para P-017; y no se crea ninguna tarea de otro tipo

CA10
Escenario: RECARGAR solo para patinetes DISPONIBLES en estación (W4)
  Dado que P-019 está `RESERVADO` en su estación y P-020 está `EN_USO`, ambos con batería < 20
  Cuando se ejecuta el proceso
  Entonces no se crea `RECARGAR` ni para P-019 ni para P-020, y sí para P-018

CA11
Escenario: ejecutar dos veces no duplica tareas (W5, ejemplo 3)
  Dado que ST-07 tiene 2 reservables y se ejecuta el proceso
  Cuando se vuelve a ejecutar el proceso a las 09:00
  Entonces sigue habiendo una sola tarea `REPONER` de ST-07 y una sola `RECARGAR` por cada patinete

CA12
Escenario: una tarea ASIGNADA también impide duplicar (W5)
  Dado que la tarea `REPONER` de ST-07 está `ASIGNADA` a u4 y ST-07 sigue con 2 reservables
  Cuando se ejecuta el proceso
  Entonces no se crea otra tarea `REPONER` para ST-07

CA13
Escenario: una tarea HECHA no impide crear otra (W5)
  Dado que la tarea `REPONER` de ST-07 está `HECHA` y ST-07 vuelve a tener 2 reservables
  Cuando se ejecuta el proceso
  Entonces se crea una nueva tarea `REPONER` `PENDIENTE` para ST-07

CA14
Escenario: fuera del horario no se genera nada (W1)
  Dado el estado de CA1
  Cuando se ejecuta el proceso a las 06:59 y a las 22:30 (Europe/Madrid)
  Entonces no se crea ninguna tarea

CA15
Escenario: a las 07:00 el proceso ya se ejecuta (W1)
  Dado el estado de CA1
  Cuando se ejecuta el proceso a las 07:00 (Europe/Madrid)
  Entonces se crea la tarea `REPONER` de ST-07

CA16
Escenario: una estación inactiva no genera tareas (W1)
  Dado que ST-09 está inactiva (semilla, capacidad 8, 0 vehículos)
  Cuando se ejecuta el proceso
  Entonces no se crea ninguna tarea para ST-09

CA17
Escenario: la cola se ordena por prioridad y por antigüedad (W6)
  Dado tareas `PENDIENTE`: `RECARGAR` de P-018 creada a las 08:30, `RECARGAR` de P-020 creada a las 08:00, `RETIRAR` de ST-02 (MEDIA) y `REPONER` de ST-07 (ALTA) creadas a las 09:00
  Cuando se consulta la cola de tareas
  Entonces el orden es: `REPONER` ST-07, `RETIRAR` ST-02, `RECARGAR` P-020, `RECARGAR` P-018 (ALTA, MEDIA y luego BAJA; dentro de la misma prioridad, la más antigua primero)

CA18
Escenario: la condición ya no se cumple, la PENDIENTE se cancela (W10, ejemplo 8)
  Dado una tarea `REPONER` `PENDIENTE` de ST-07 y que varios usuarios devuelven bicis hasta que los reservables superan el 25 %
  Cuando se vuelve a ejecutar el proceso
  Entonces la tarea pasa a `CANCELADA`

CA19
Escenario: las tareas ASIGNADA no se tocan (W10)
  Dado una tarea `REPONER` de ST-07 `ASIGNADA` a u4 y que los reservables de ST-07 superan el 25 %
  Cuando se vuelve a ejecutar el proceso
  Entonces la tarea sigue `ASIGNADA` a u4

CA20
Escenario: una RECARGAR PENDIENTE se cancela si el patinete ya tiene 20 % o más (W10)
  Dado una tarea `RECARGAR` `PENDIENTE` de P-018 y que P-018 pasa a batería 20
  Cuando se vuelve a ejecutar el proceso
  Entonces la tarea pasa a `CANCELADA`

## [US-34] Tomar y completar tareas

Épica: CR2 · **nueva**
Como OPERARIO quiero tomar una tarea y completarla para que la estación o el vehículo vuelvan a estar en orden.

Toda la historia es nueva. Al completar `RECOGER` se reutiliza `validarRecogida` (US-17): el rechazo `ESTACION_LLENA` ya existe en esa función, pero la acción de completar la tarea no, así que los criterios fallan igualmente antes del código.

CA1
Escenario: tomar una tarea PENDIENTE (W7)
  Dado una tarea `REPONER` `PENDIENTE` de ST-07
  Cuando u4 (OPERARIO) la toma
  Entonces la respuesta es 200 y la tarea queda `ASIGNADA` con `asignadaA` "u4"

CA2
Escenario: un USUARIO no puede tomar tareas (W7, ejemplo 7)
  Dado una tarea `PENDIENTE`
  Cuando u1 (USUARIO) intenta tomarla
  Entonces la respuesta es 409 o 422 con `{ "code": "ROL_NO_AUTORIZADO" }` y la tarea sigue `PENDIENTE` sin `asignadaA`

CA3
Escenario: la cuarta tarea asignada se rechaza (W7, ejemplo 7)
  Dado que u4 ya tiene 3 tareas `ASIGNADA` y existe una cuarta `PENDIENTE`
  Cuando u4 intenta tomar la cuarta
  Entonces la respuesta es 409 o 422 con `{ "code": "CUPO_OPERARIO" }` y la cuarta sigue `PENDIENTE`

CA4
Escenario: la tercera tarea asignada se permite (W7)
  Dado que u4 tiene 2 tareas `ASIGNADA`
  Cuando u4 toma una tercera
  Entonces la respuesta es 200

CA5
Escenario: completar una tarea libera cupo (W7)
  Dado que u4 tiene 3 tareas `ASIGNADA`, una `PENDIENTE` más, y una de las 3 pasa a `HECHA`
  Cuando u4 toma la `PENDIENTE`
  Entonces la respuesta es 200

CA6
Escenario: completar REPONER mueve los vehículos a la estación (W8, ejemplo 5)
  Dado que u4 tiene la tarea `REPONER` `ASIGNADA` de ST-07 (2 vehículos presentes, `cantidad` 4) y ST-01 con 10 bicis
  Cuando u4 la completa con `{ "origenId": "ST-01", "vehiculoIds": ["B-001", "B-002", "B-003", "B-004"] }`
  Entonces la respuesta es 200, la tarea queda `HECHA` con `hechaEn` a las 09:00, ST-07 pasa a tener 6 vehículos presentes y ST-01 a 6 bicis, y B-001 a B-004 siguen `DISPONIBLE` con `estacionId` "ST-07"

CA7
Escenario: completar RETIRAR mueve los vehículos al destino (W8)
  Dado que u4 tiene la tarea `RETIRAR` `ASIGNADA` de ST-02 (13 vehículos presentes, `cantidad` 3) y ST-08 con 9 docks libres
  Cuando u4 la completa con `{ "destinoId": "ST-08", "vehiculoIds": ["B-011", "B-012", "B-013"] }`
  Entonces la respuesta es 200, la tarea queda `HECHA`, ST-02 pasa a 10 vehículos presentes y ST-08 a 10, y B-011 a B-013 quedan `DISPONIBLE` con `estacionId` "ST-08"

CA8
Escenario: completar RECOGER aplica la recogida de CR1 (W8, C7)
  Dado que u4 tiene la tarea `RECOGER` `ASIGNADA` de P-017, `FUERA_DE_ESTACION` en `Z-01` con batería 17
  Cuando u4 la completa con `{ "estacionId": "ST-02" }`
  Entonces la respuesta es 200, la tarea queda `HECHA` y P-017 queda `DISPONIBLE` en "ST-02" con `zonaId` `null` y batería 17

CA9
Escenario: completar RECARGAR pone la batería al 100 % (W8)
  Dado que u4 tiene la tarea `RECARGAR` `ASIGNADA` de P-018 con batería 19
  Cuando u4 la completa
  Entonces la respuesta es 200, la tarea queda `HECHA` y P-018 tiene batería 100 y sigue `DISPONIBLE` en "ST-07"

CA10
Escenario: la estación destino se llena (W8, W9, ejemplo 6)
  Dado que u4 tiene la tarea `REPONER` `ASIGNADA` de ST-07 y ST-07 tiene 11 vehículos presentes (capacidad 12)
  Cuando u4 la completa con 2 vehículos de ST-01
  Entonces la respuesta es 409 o 422 con `{ "code": "ESTACION_LLENA" }` (11 + 2 > 12), la tarea sigue `ASIGNADA` y ningún vehículo se mueve

CA11
Escenario: límite exacto de docks libres (W9)
  Dado el estado de CA10 con ST-07 en 10 vehículos presentes
  Cuando u4 la completa con 2 vehículos de ST-01
  Entonces la respuesta es 200 (10 + 2 = 12) y ST-07 queda con 12 vehículos presentes

CA12
Escenario: RETIRAR hacia un destino sin docks para todos (W9)
  Dado que u4 tiene la tarea `RETIRAR` `ASIGNADA` de ST-02 y ST-01 tiene 2 docks libres (semilla)
  Cuando u4 la completa con `{ "destinoId": "ST-01", "vehiculoIds": ["B-011", "B-012", "B-013"] }`
  Entonces la respuesta es 409 o 422 con `{ "code": "ESTACION_LLENA" }` y ningún vehículo se mueve

CA13
Escenario: sin vehículos no se completa (W9)
  Dado que u4 tiene la tarea `REPONER` `ASIGNADA` de ST-07
  Cuando u4 la completa con `{ "origenId": "ST-01", "vehiculoIds": [] }`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULOS_INSUFICIENTES" }` y la tarea sigue `ASIGNADA`

CA14
Escenario: un vehículo que no está DISPONIBLE (W8, W9)
  Dado que u4 tiene la tarea `REPONER` `ASIGNADA` de ST-07 y B-060 está `AVERIADO` en ST-08
  Cuando u4 la completa con `{ "origenId": "ST-08", "vehiculoIds": ["B-060"] }`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }` y la tarea sigue `ASIGNADA`

CA15
Escenario: un vehículo que no está en la estación de origen (W9)
  Dado que u4 tiene la tarea `REPONER` `ASIGNADA` de ST-07, B-001 está en ST-01 y B-011 en ST-02
  Cuando u4 la completa con `{ "origenId": "ST-02", "vehiculoIds": ["B-011", "B-001"] }`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }` y ni B-011 ni B-001 se mueven

CA16
Escenario: RECOGER hacia una estación llena (W8, C7)
  Dado que u4 tiene la tarea `RECOGER` `ASIGNADA` de P-017 y ST-07 con 12 vehículos presentes
  Cuando u4 la completa con `{ "estacionId": "ST-07" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "ESTACION_LLENA" }`, la tarea sigue `ASIGNADA` y P-017 sigue `FUERA_DE_ESTACION`

## [US-35] Añadir al panel los KPI de tareas

Épica: CR2 · **modifica US-32** (issue #81; spec `panel-flota`, aún sin crear en `openspec/specs/`)
Como GESTOR quiero ver cuántas tareas hay abiertas y cuánto se tarda en resolverlas para medir la respuesta del equipo de mantenimiento.

Los criterios de rol de US-32 (CA10 y CA11: `ROL_NO_AUTORIZADO` para `USUARIO` y `OPERARIO`) siguen valiendo para esta ruta y no se repiten. Los nombres de los campos nuevos del `GET /panel` los fija la spec. Las cifras de estos criterios son nuestras (CR2 no da ejemplos numéricos de W11).

CA1
Escenario: tareas abiertas cuentan PENDIENTE y ASIGNADA (W11)
  Dado 2 tareas `PENDIENTE`, 1 `ASIGNADA`, 1 `HECHA` y 1 `CANCELADA`
  Cuando u5 hace `GET /panel`
  Entonces las tareas abiertas son 3

CA2
Escenario: tareas abiertas tras el proceso con la semilla (W11, ejemplo 4)
  Dado el estado semilla y el proceso ejecutado a las 09:00 (3 tareas `RECARGAR`)
  Cuando u5 hace `GET /panel`
  Entonces las tareas abiertas son 3

CA3
Escenario: tiempo medio de resolución en minutos (W11)
  Dado 2 tareas `HECHA` hace 1 día: una con `creadaEn` 08:00 y `hechaEn` 08:30, otra con `creadaEn` 08:00 y `hechaEn` 09:00
  Cuando u5 hace `GET /panel`
  Entonces el tiempo medio de resolución es 45 minutos

CA4
Escenario: solo cuentan las HECHA de los últimos 7 días (W11)
  Dado el estado de CA3 y una tarea `HECHA` hace 10 días que tardó 600 minutos
  Cuando u5 hace `GET /panel`
  Entonces el tiempo medio sigue siendo 45 minutos

CA5
Escenario: las tareas no HECHA no entran en el tiempo medio (W11)
  Dado el estado de CA3 y una tarea `PENDIENTE` creada hace 2 días, una `ASIGNADA` y una `CANCELADA`
  Cuando u5 hace `GET /panel`
  Entonces el tiempo medio sigue siendo 45 minutos

## [US-36] Ver y gestionar mis tareas desde la pantalla

Épica: CR2 · **nueva** (UI, wireframe «Mis tareas · Pau»)
Como OPERARIO quiero ver mi cola de tareas y tomarlas o completarlas desde la pantalla para trabajar sin usar la API.

Datos de los CA de UI: u4 (Pau) seleccionado en el selector de usuario de demo; ST-07 con 0 reservables (`REPONER` ALTA, `cantidad` 6), `RETIRAR` de ST-02 con `cantidad` 3 `ASIGNADA` a u4, y `RECARGAR` de P-018 con batería 19 `PENDIENTE`. Los controles del wireframe son «Tomar» y «Completar»; el formulario de completar `REPONER`, `RETIRAR` y `RECOGER` (origen, destino, vehículos) no está dibujado y queda como pregunta abierta, por eso solo `RECARGAR` tiene criterio de completar en UI.

CA1 (UI)
Escenario: la pantalla muestra la cola del operario
  Dado el estado descrito arriba
  Cuando u4 abre la pantalla «Mis tareas»
  Entonces ve el título "Mis tareas · Pau" y tres filas en este orden: "ALTA REPONER CPI · faltan 6 PENDIENTE" con botón "Tomar"; "MEDIA RETIRAR Biblioteca General · sobran 3 ASIGNADA" con botón "Completar"; "BAJA RECARGAR P-018 (19 %) PENDIENTE" con botón "Tomar"

CA2 (UI)
Escenario: «Tomar» asigna la tarea
  Dado que u4 ve la fila "ALTA REPONER CPI · faltan 6" `PENDIENTE` con el botón "Tomar"
  Cuando u4 pulsa "Tomar" en esa fila
  Entonces la fila muestra el estado "ASIGNADA" y el botón "Completar", y ya no ofrece "Tomar"

CA3 (UI)
Escenario: «Tomar» con el cupo lleno muestra el error
  Dado que u4 ya tiene 3 tareas `ASIGNADA` y ve una fila `PENDIENTE`
  Cuando u4 pulsa "Tomar" en esa fila
  Entonces ve el mensaje del error con su código, `<message> (CUPO_OPERARIO)`, y la fila sigue en "PENDIENTE" con el botón "Tomar"

CA4 (UI)
Escenario: «Completar» una recarga
  Dado que u4 tiene la fila "BAJA RECARGAR P-018 (19 %)" en estado "ASIGNADA" con el botón "Completar"
  Cuando u4 pulsa "Completar" en esa fila
  Entonces la fila muestra el estado "HECHA" y ya no ofrece botones

## Preguntas abiertas para una persona

1. **Ejecución del proceso (W1).** CR2 dice «endpoint o tarea». ¿Endpoint propio (p. ej. `POST /api/rebalanceo/ejecutar`) o se engancha a `POST /api/mantenimiento/ejecutar` (US-8/US-10, que ya devuelve `{ reservasCaducadas }`)? ¿Hace falta rol (`GESTOR` u `OPERARIO`) o es como el mantenimiento, sin cabecera? Los CA de US-33 no lo fijan.
2. **Fuera de horario.** ¿Qué responde el proceso a las 06:59 o a las 22:30: 200 sin tareas o un error (p. ej. `FUERA_DE_SERVICIO`, como en reservas)? CR2 no da código. ¿Las 22:00 exactas entran o no (la decisión de US-6 fue `[07:00, 22:00)`)? US-33 CA14 solo fija que no se crea nada.
3. **Rutas y consulta de la cola.** CR2 no define rutas de tareas (listar la cola, tomar, completar). Los CA de US-33 CA17 y US-36 requieren un listado: ¿quién puede verlo (solo `OPERARIO`, también `GESTOR`)? ¿Puede una persona sin rol operario ver la pantalla «Mis tareas»? No hay CA de rol para la lectura.
4. **Completar: reglas sin código en CR2.** (a) ¿Puede completar una tarea otro operario distinto de `asignadaA`? (b) ¿`ROL_NO_AUTORIZADO` también al completar (W8 no lo cita)? (c) ¿Qué código al tomar o completar una tarea que no está en el estado correcto (ya `ASIGNADA`, `HECHA`, `CANCELADA`)? Si no hay código en CR2, propongo 422 `VALIDATION_ERROR` o un código nuevo a decidir (no inventado aquí).
5. **`vehiculoIds` frente a `cantidad`.** W9 solo exige al menos 1 vehículo. ¿Se puede completar con menos (o más) vehículos que `cantidad`? Los CA no lo exigen; ¿tras completar parcialmente la tarea queda `HECHA` y el siguiente proceso crea otra?
6. **`RETIRAR`: ¿origen = estación de la tarea?** W9 dice «en la estación de origen»; asumo que en `RETIRAR` los vehículos deben estar en la estación de la tarea y en `REPONER` en `origenId`. Confirmar. ¿La estación de origen de `REPONER` puede ser cualquiera con vehículos disponibles (aunque quede por debajo del umbral)?
7. **Reevaluación de prioridad (W10).** Si una `REPONER` `PENDIENTE` de prioridad `MEDIA` se queda con 0 reservables, ¿sube a `ALTA` o se conserva? CR2 solo habla de cancelar. Sin CA.
8. **W10 para `RECOGER` y `RECARGAR`.** He interpretado «la condición ya no se cumple» de forma general (US-33 CA20 cubre `RECARGAR`). Confirmar, y si se quiere un CA análogo para `RECOGER` (vehículo recogido por otra vía) y `RETIRAR`.
9. **Cálculo del tiempo medio (W11).** Asumo `hechaEn − creadaEn` (el diccionario no guarda la fecha de asignación). ¿Redondeo (entero, un decimal como la disponibilidad)? ¿Valor sin tareas `HECHA` en 7 días (`null`, 0)? ¿«Últimos 7 días» = ventana móvil de 168 h hasta `now`, como US-13? Los CA usan casos claramente dentro o fuera de la ventana y no cubren el caso vacío.
10. **UI del panel.** CR2 añade KPI al panel pero el wireframe de E4 no los dibuja. US-35 es solo API; ¿se quiere un criterio de UI (texto de los indicadores)?
11. **UI «Mis tareas».** (a) El wireframe escribe «Biblioteca»; uso el nombre de E1 «Biblioteca General» (misma decisión que «Área Deportiva» en US-32). (b) La lista mezcla `PENDIENTE` y `ASIGNADA`: ¿se muestran las `ASIGNADA` de otros operarios? ¿y las `HECHA`/`CANCELADA`? CA4 de US-36 asume que una tarea completada se queda visible como «HECHA». (c) Falta el formulario de completar `REPONER`/`RETIRAR`/`RECOGER`: si se quiere en UI, hay que decidir los controles. (d) El texto de error de UI sigue la convención de US-11 (`<message> (<code>)`).
12. **Seeds y `reservable`.** `reservable` usado para contar reservables de una estación = `DISPONIBLE` y batería >= 20 (US-4 y US-14). Confirmar que un patinete `DISPONIBLE` con batería 19 no cuenta (P-018 en ST-07 no cuenta como reservable).
13. **Reutilización de US-17.** ¿Se extrae `validarRecogida` a un módulo común usado también por completar `RECOGER`? Si se cambia su firma, hay que hacer `modify-spec` sobre `recogida-vehiculo` (issue #59).
