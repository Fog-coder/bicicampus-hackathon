# Historias de E4 · Incidencias, mantenimiento y panel de flota

Épica de origen: E4 (`docs/epicas/E4.md`). Roles (E0): `USUARIO` reporta, `OPERARIO` atiende la cola, `GESTOR` consulta el panel. Contexto: E0 (usuarios semilla), E1 (flota; B-060 `AVERIADO` en ST-08) y E2 (reservas y préstamos; R2 `AVERIADO` no se reserva ni se desbloquea).

Numeración: continúa tras US-25 (E3). US-18 no aparece en ningún fichero de historias y no se reutiliza.

Salvo que se diga otra cosa, el reloj está fijado en **martes 1-dic-2026, 09:10 (Europe/Madrid)** con el estado semilla: todos los vehículos `DISPONIBLE` salvo B-060 `AVERIADO`, y una incidencia `GRAVE` de tipo `FRENOS`, `ABIERTA`, sobre B-060, reportada por u2 el 29-nov-2026 con la descripción "Freno trasero sin respuesta". Las rutas van bajo el prefijo `/api`; el usuario de demo se identifica con la cabecera `X-Usuario-Id` (u1 a u5). Los errores de negocio devuelven 409 o 422 con `{ code, message }`. Importes en céntimos.

Tipos y gravedad (épica): `FRENOS` y `PINCHAZO` son `GRAVE`; `BATERIA`, `LUCES`, `CADENA` y `OTRO` son `LEVE`.

## [US-26] Reportar una incidencia sobre un vehículo

Épica: E4
Como USUARIO quiero reportar una incidencia sobre un vehículo para avisar de un problema.

CA1
Escenario: incidencia leve registrada (tipo y gravedad)
  Dado que u1 usa el estado semilla
  Cuando u1 hace `POST /vehiculos/B-004/incidencias` con `{ "tipo": "LUCES", "descripcion": "Luz trasera no enciende" }`
  Entonces la respuesta es 201 y la incidencia tiene `vehiculoId` "B-004", `usuarioId` "u1", `gravedad` "LEVE", `estado` "ABIERTA" y `creadaEn` a las 09:10 del 1-dic-2026

CA2
Escenario: incidencia grave registrada (tipo y gravedad)
  Dado que u1 usa el estado semilla
  Cuando u1 hace `POST /vehiculos/B-003/incidencias` con `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }`
  Entonces la respuesta es 201 y la incidencia tiene `gravedad` "GRAVE" y `estado` "ABIERTA"

CA3
Escenario: descripción demasiado corta (R1)
  Dado que u1 usa el estado semilla
  Cuando u1 reporta `OTRO` sobre B-005 con la descripción "mal" (3 caracteres)
  Entonces la respuesta es 409 o 422 con `{ "code": "DESCRIPCION_INVALIDA" }` y no se crea ninguna incidencia

CA4
Escenario: límites de longitud de la descripción (R1)
  Dado que u1 usa el estado semilla
  Cuando u1 reporta `OTRO` sobre B-005 con una descripción de exactamente 5 caracteres
  Entonces la respuesta es 201
  Y al reportar `OTRO` sobre B-006 con una descripción de exactamente 200 caracteres la respuesta es 201
  Y al reportar `OTRO` sobre B-007 con una descripción de 4 caracteres, o de 201 caracteres, la respuesta es 409 o 422 con `{ "code": "DESCRIPCION_INVALIDA" }`

CA5
Escenario: descripción ausente (R1)
  Dado que u1 usa el estado semilla
  Cuando u1 reporta `OTRO` sobre B-005 sin el campo `descripcion`
  Entonces la respuesta es 409 o 422 con `{ "code": "DESCRIPCION_INVALIDA" }`

CA6
Escenario: batería solo en patinetes, rechazo en bici (R2)
  Dado que B-005 es una bici
  Cuando u1 reporta `BATERIA` sobre B-005 con la descripción "Sin batería"
  Entonces la respuesta es 409 o 422 con `{ "code": "TIPO_NO_APLICABLE" }`

CA7
Escenario: batería en patinete permitida (R2)
  Dado que P-001 es un patinete
  Cuando u1 reporta `BATERIA` sobre P-001 con la descripción "No carga la batería"
  Entonces la respuesta es 201 y la incidencia tiene `gravedad` "LEVE"

CA8
Escenario: incidencia duplicada del mismo usuario (R3)
  Dado que u1 ya reportó `LUCES` sobre B-004 y la incidencia sigue `ABIERTA`
  Cuando u1 repite `LUCES` sobre B-004
  Entonces la respuesta es 409 o 422 con `{ "code": "INCIDENCIA_DUPLICADA" }`

CA9
Escenario: la duplicada deja de contar cuando la suya está resuelta (R3)
  Dado que la incidencia `LUCES` de u1 sobre B-004 está `RESUELTA`
  Cuando u1 reporta otra vez `LUCES` sobre B-004
  Entonces la respuesta es 201

CA10
Escenario: la regla de duplicada es por usuario (R3)
  Dado que u2 tiene una incidencia `FRENOS` `ABIERTA` sobre B-060 (semilla)
  Cuando u1 reporta `FRENOS` sobre B-060 con la descripción "Frenos sin respuesta"
  Entonces la respuesta es 201

CA11
Escenario: sexta incidencia del día (R4)
  Dado que u1 ya reportó 5 incidencias hoy, todas sobre vehículos y tipos distintos
  Cuando u1 reporta una sexta incidencia hoy sobre otro vehículo
  Entonces la respuesta es 409 o 422 con `{ "code": "LIMITE_INCIDENCIAS" }`

CA12
Escenario: quinta incidencia del día permitida (R4)
  Dado que u1 ya reportó 4 incidencias hoy
  Cuando u1 reporta una quinta incidencia hoy
  Entonces la respuesta es 201

CA13
Escenario: el límite se cuenta por día natural en Madrid (R4)
  Dado que u1 reportó 5 incidencias el 30-nov a las 23:50 (Europe/Madrid)
  Cuando u1 reporta una incidencia el 1-dic a las 09:10
  Entonces la respuesta es 201

CA14
Escenario: el límite es por usuario (R4)
  Dado que u1 ya reportó 5 incidencias hoy
  Cuando u2 reporta una incidencia hoy
  Entonces la respuesta es 201

CA15
Escenario: tipo fuera del catálogo
  Dado que u1 usa el estado semilla
  Cuando u1 reporta el tipo "RUIDO" sobre B-005 con la descripción "Hace un ruido raro"
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` (entrada inválida sin código en la épica)

## [US-27] Poner el vehículo en avería por una incidencia grave

Épica: E4
Como USUARIO quiero que una bici con los frenos rotos deje de aparecer como disponible para que nadie la reserve ni se la lleve.

CA1
Escenario: grave sobre vehículo disponible (R5)
  Dado que B-003 está `DISPONIBLE`
  Cuando u1 reporta `PINCHAZO` sobre B-003 con la descripción "Rueda delantera pinchada"
  Entonces la respuesta es 201 y B-003 pasa a `AVERIADO`

CA2
Escenario: leve no cambia el estado (R6)
  Dado que B-004 está `DISPONIBLE`
  Cuando u1 reporta `LUCES` sobre B-004 con la descripción "Luz trasera no enciende"
  Entonces la respuesta es 201 y B-004 sigue `DISPONIBLE`

CA3
Escenario: grave sobre vehículo reservado anula la reserva (R5)
  Dado que u2 tiene una reserva `ACTIVA` sobre B-005 (estado `RESERVADO`)
  Cuando u1 reporta `FRENOS` sobre B-005 con la descripción "Frenos sin respuesta"
  Entonces B-005 pasa a `AVERIADO` y la reserva de u2 deja de estar `ACTIVA`

CA4
Escenario: leve sobre vehículo reservado no anula la reserva (R6)
  Dado que u2 tiene una reserva `ACTIVA` sobre B-005 (estado `RESERVADO`)
  Cuando u1 reporta `LUCES` sobre B-005 con la descripción "Luz trasera floja"
  Entonces B-005 sigue `RESERVADO` y la reserva de u2 sigue `ACTIVA`

CA5
Escenario: grave sobre vehículo en uso, el préstamo sigue (R5)
  Dado que u1 tiene un préstamo `EN_CURSO` sobre B-006 (estado `EN_USO`)
  Cuando u1 reporta `FRENOS` sobre B-006 con la descripción "Frenos sin respuesta"
  Entonces la respuesta es 201, el préstamo sigue `EN_CURSO` y B-006 sigue `EN_USO`

CA6
Escenario: al devolver un vehículo con avería grave queda averiado (R5)
  Dado el estado de CA5
  Cuando u1 devuelve B-006 en ST-05 a los 12 minutos
  Entonces el préstamo queda `FINALIZADO` y B-006 queda `AVERIADO` en ST-05 en lugar de `DISPONIBLE`

CA7
Escenario: al devolver con avería leve queda disponible (R6)
  Dado que u1 tiene un préstamo `EN_CURSO` sobre B-006 y reportó `LUCES` sobre B-006
  Cuando u1 devuelve B-006 en ST-05
  Entonces B-006 queda `DISPONIBLE` en ST-05

CA8
Escenario: un vehículo averiado no se reserva (R5, E2 R2)
  Dado que B-003 está `AVERIADO` por una incidencia `PINCHAZO`
  Cuando u2 intenta reservar B-003
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

CA9
Escenario: un vehículo averiado no se desbloquea (R5, E2 R2)
  Dado que B-003 está `AVERIADO` por una incidencia `PINCHAZO`
  Cuando u2 hace `POST /vehiculos/B-003/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

## [US-28] No cobrar el viaje si el titular reporta una avería grave

Épica: E4
Como USUARIO quiero no pagar un viaje en el que se me ha estropeado el vehículo para no perder dinero por una avería.

CA1
Escenario: titular reporta grave durante el préstamo, no se cobra (R7)
  Dado que u1 tiene un préstamo `EN_CURSO` sobre una bici B-006 y reporta `FRENOS` sobre B-006
  Cuando u1 devuelve B-006 en ST-05 a los 12 minutos
  Entonces el préstamo queda con `importeCent` = 0 y `recargoCent` = 0

CA2
Escenario: sin cobro aunque el viaje tuviera importe (R7)
  Dado que u1 tiene un préstamo `EN_CURSO` sobre una bici y reporta `PINCHAZO` sobre ella
  Cuando u1 devuelve la bici con `minutos` = 46 (sin la incidencia serían 100)
  Entonces `importeCent` = 0 y `recargoCent` = 0

CA3
Escenario: sin recargo aunque el viaje exceda las 4 horas (R7)
  Dado que u1 tiene un préstamo `EN_CURSO` sobre una bici y reporta `FRENOS` sobre ella
  Cuando u1 devuelve la bici con `minutos` = 260 (`excedido`)
  Entonces `importeCent` = 0 y `recargoCent` = 0

CA4
Escenario: una incidencia leve del titular no anula el cobro (R7)
  Dado que u1 tiene un préstamo `EN_CURSO` sobre una bici y reporta `LUCES` sobre ella
  Cuando u1 devuelve la bici con `minutos` = 46
  Entonces `importeCent` = 100

CA5
Escenario: una grave reportada por otra persona no anula el cobro (R7)
  Dado que u1 tiene un préstamo `EN_CURSO` sobre una bici y u2 reporta `FRENOS` sobre ella
  Cuando u1 devuelve la bici con `minutos` = 46
  Entonces `importeCent` = 100

## [US-29] Consultar la cola de incidencias

Épica: E4
Como OPERARIO quiero ver las incidencias ordenadas por prioridad para saber qué tengo que arreglar primero.

CA1
Escenario: cola con el dato semilla (R8)
  Dado el estado semilla
  Cuando u4 hace `GET /incidencias?estado=ABIERTA`
  Entonces la respuesta es 200 con una incidencia: `vehiculoId` "B-060", `tipo` "FRENOS", `gravedad` "GRAVE", `estado` "ABIERTA", `usuarioId` "u2" y `descripcion` "Freno trasero sin respuesta"

CA2
Escenario: la cola filtra por estado (R8)
  Dado que hay una incidencia `ABIERTA` y otra `EN_REPARACION`
  Cuando u4 hace `GET /incidencias?estado=EN_REPARACION`
  Entonces la respuesta contiene solo la incidencia `EN_REPARACION`

CA3
Escenario: orden por gravedad y luego antigüedad (R10)
  Dado las incidencias `ABIERTA`: B-060 `GRAVE` del 29-nov, B-004 `LEVE` del 30-nov y B-003 `GRAVE` del 1-dic a las 09:10
  Cuando u4 hace `GET /incidencias?estado=ABIERTA`
  Entonces el orden es B-060, B-003 y B-004 (`GRAVE` primero y, dentro de cada gravedad, la más antigua primero)

CA4
Escenario: una leve antigua va detrás de una grave reciente (R10)
  Dado una incidencia `LEVE` del 29-nov y una `GRAVE` del 1-dic
  Cuando u4 consulta la cola
  Entonces la `GRAVE` aparece antes que la `LEVE`

CA5
Escenario: un USUARIO no puede ver la cola (R8)
  Dado que u1 es `USUARIO`
  Cuando u1 hace `GET /incidencias`
  Entonces la respuesta es 409 o 422 con `{ "code": "ROL_NO_AUTORIZADO" }`

CA6
Escenario: un GESTOR no puede ver la cola (R8)
  Dado que u5 es `GESTOR`
  Cuando u5 hace `GET /incidencias`
  Entonces la respuesta es 409 o 422 con `{ "code": "ROL_NO_AUTORIZADO" }`

CA7
Escenario: estado fuera del ciclo de vida
  Dado que u4 es `OPERARIO`
  Cuando u4 hace `GET /incidencias?estado=CERRADA`
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` (entrada inválida sin código en la épica)

CA8 (UI)
Escenario: la pantalla muestra la cola del operario
  Dado que el selector de usuario de demo está en u4 y existen B-060 `GRAVE` `ABIERTA` y B-004 `LEVE` `ABIERTA` (las filas del wireframe)
  Cuando u4 abre la pantalla de la cola
  Entonces ve la sección "Cola del operario" con la fila de B-060 antes que la de B-004, y cada fila muestra la gravedad ("GRAVE" o "LEVE"), el vehículo, el tipo ("Frenos", "Luces"), la descripción entre comillas ("Freno trasero sin respuesta"), el estado "ABIERTA" y un botón "Tomar"

## [US-30] Cambiar el estado de una incidencia

Épica: E4
Como OPERARIO quiero pasar una incidencia por su ciclo de vida para reflejar el avance de la reparación.

CA1
Escenario: de ABIERTA a EN_REPARACION (R9)
  Dado la incidencia semilla de B-060 `ABIERTA`
  Cuando u4 la pasa a `EN_REPARACION`
  Entonces la respuesta es 200 y la incidencia queda `EN_REPARACION`

CA2
Escenario: de EN_REPARACION a RESUELTA (R9)
  Dado la incidencia de B-060 en `EN_REPARACION`
  Cuando u4 la pasa a `RESUELTA`
  Entonces la respuesta es 200, la incidencia queda `RESUELTA` y `resueltaEn` es el instante actual

CA3
Escenario: no se puede saltar de ABIERTA a RESUELTA (R9)
  Dado la incidencia semilla de B-060 `ABIERTA`
  Cuando u4 la pasa directamente a `RESUELTA`
  Entonces la respuesta es 409 o 422 con `{ "code": "TRANSICION_INVALIDA" }` y la incidencia sigue `ABIERTA`

CA4
Escenario: no se puede volver de EN_REPARACION a ABIERTA (R9)
  Dado la incidencia de B-060 en `EN_REPARACION`
  Cuando u4 la pasa a `ABIERTA`
  Entonces la respuesta es 409 o 422 con `{ "code": "TRANSICION_INVALIDA" }`

CA5
Escenario: una incidencia resuelta no se reabre (R9)
  Dado una incidencia `RESUELTA`
  Cuando u4 la pasa a `EN_REPARACION`
  Entonces la respuesta es 409 o 422 con `{ "code": "TRANSICION_INVALIDA" }`

CA6
Escenario: un USUARIO no cambia el estado (R8)
  Dado la incidencia semilla de B-060 `ABIERTA`
  Cuando u1 intenta pasarla a `EN_REPARACION`
  Entonces la respuesta es 409 o 422 con `{ "code": "ROL_NO_AUTORIZADO" }` y la incidencia sigue `ABIERTA`

CA7 (UI)
Escenario: el botón "Tomar" pasa la incidencia a EN_REPARACION
  Dado que u4 ve en "Cola del operario" la fila de B-060 `ABIERTA` con el botón "Tomar"
  Cuando u4 pulsa "Tomar" en esa fila
  Entonces la fila de B-060 muestra el estado "EN_REPARACION" y ya no ofrece el botón "Tomar"

## [US-31] Resolver una incidencia y reponer el vehículo

Épica: E4
Como OPERARIO quiero que al resolver una incidencia el vehículo vuelva a estar disponible para que se pueda volver a usar.

CA1
Escenario: resolver la única grave devuelve el vehículo a DISPONIBLE en su estación (R11)
  Dado que B-060 está `AVERIADO` en ST-08 con la incidencia semilla en `EN_REPARACION` como única incidencia `GRAVE` sin resolver
  Cuando u4 la pasa a `RESUELTA`
  Entonces B-060 queda `DISPONIBLE` en ST-08

CA2
Escenario: recorrido completo con el dato semilla (R9, R11)
  Dado el estado semilla
  Cuando u4 pasa la incidencia de B-060 a `EN_REPARACION` y luego a `RESUELTA`
  Entonces B-060 vuelve a `DISPONIBLE` en ST-08

CA3
Escenario: quedan otras graves sin resolver (R11)
  Dado que B-060 está `AVERIADO` con dos incidencias `GRAVE` sin resolver, una `EN_REPARACION` y otra `ABIERTA`
  Cuando u4 resuelve la que está `EN_REPARACION`
  Entonces B-060 sigue `AVERIADO`

CA4
Escenario: resolver la última grave tras haber resuelto otra (R11)
  Dado el estado de CA3 tras resolver la primera, y la segunda pasada a `EN_REPARACION`
  Cuando u4 resuelve la segunda
  Entonces B-060 queda `DISPONIBLE` en ST-08

CA5
Escenario: una leve pendiente no impide la reposición (R11)
  Dado que B-060 está `AVERIADO` con una `GRAVE` `EN_REPARACION` y una `LEVE` `ABIERTA`
  Cuando u4 resuelve la `GRAVE`
  Entonces B-060 queda `DISPONIBLE`

CA6
Escenario: resolver una leve no repone un vehículo averiado (R11)
  Dado que B-060 está `AVERIADO` con una `GRAVE` `ABIERTA` y una `LEVE` `EN_REPARACION`
  Cuando u4 resuelve la `LEVE`
  Entonces B-060 sigue `AVERIADO`

CA7
Escenario: resolver una incidencia de batería carga el patinete al 100 % (R11)
  Dado que P-017 tiene batería 20 y u1 reportó `BATERIA` sobre P-017 con la incidencia en `EN_REPARACION`
  Cuando u4 la pasa a `RESUELTA`
  Entonces la batería de P-017 es 100 y el vehículo sigue `DISPONIBLE`

CA8
Escenario: resolver una incidencia que no es de batería no toca la batería (R11)
  Dado que P-017 tiene batería 20 y una incidencia `LUCES` en `EN_REPARACION`
  Cuando u4 la pasa a `RESUELTA`
  Entonces la batería de P-017 sigue en 20

## [US-32] Consultar el panel de flota

Épica: E4
Como GESTOR quiero ver de un vistazo cómo está la flota hoy para tomar decisiones.

CA1
Escenario: panel con los datos semilla (KPIs)
  Dado el estado semilla (80 vehículos, B-060 `AVERIADO`)
  Cuando u5 hace `GET /panel`
  Entonces la respuesta es 200 con disponibilidad 100,0 % (79 de 79), 0 viajes hoy, ingresos de hoy 0 céntimos, 1 incidencia abierta (1 `GRAVE`, 0 `LEVE`) y top 3 estaciones vacío

CA2
Escenario: disponibilidad con un vehículo en uso (KPI disponibilidad)
  Dado que u1 desbloquea B-001 (pasa a `EN_USO`)
  Cuando u5 hace `GET /panel`
  Entonces la disponibilidad es 98,7 % (78 `DISPONIBLE` de 79 vehículos no averiados, con 1 decimal) y los viajes de hoy son 1

CA3
Escenario: los averiados no cuentan en el denominador (KPI disponibilidad)
  Dado que B-003 también pasa a `AVERIADO` (2 averiados, 78 `DISPONIBLE`)
  Cuando u5 hace `GET /panel`
  Entonces la disponibilidad es 100,0 % (78 de 78)

CA4
Escenario: viajes de hoy cuentan en curso y finalizados del día natural (KPI viajes)
  Dado un préstamo `EN_CURSO` con `inicio` hoy a las 08:00, un préstamo `FINALIZADO` con `inicio` hoy a las 07:30 y un préstamo con `inicio` el 30-nov a las 23:50 (Europe/Madrid)
  Cuando u5 hace `GET /panel`
  Entonces los viajes de hoy son 2

CA5
Escenario: ingresos de hoy suman importe y recargo de los finalizados con fin hoy (KPI ingresos)
  Dado dos préstamos `FINALIZADO` con `fin` hoy: uno con `importeCent` = 100 y `recargoCent` = 500 y otro con `importeCent` = 50 y `recargoCent` = 0
  Cuando u5 hace `GET /panel`
  Entonces los ingresos de hoy son 650 céntimos

CA6
Escenario: los ingresos excluyen préstamos en curso y finalizados otro día (KPI ingresos)
  Dado un préstamo `EN_CURSO`, y un préstamo `FINALIZADO` con `fin` el 30-nov y `importeCent` = 200
  Cuando u5 hace `GET /panel`
  Entonces los ingresos de hoy son 0 céntimos

CA7
Escenario: incidencias abiertas incluyen EN_REPARACION y excluyen RESUELTA, con desglose (KPI incidencias)
  Dado una incidencia `GRAVE` `ABIERTA`, una `GRAVE` `EN_REPARACION`, una `LEVE` `ABIERTA` y una `LEVE` `RESUELTA`
  Cuando u5 hace `GET /panel`
  Entonces las incidencias abiertas son 3, con 2 `GRAVE` y 1 `LEVE`

CA8
Escenario: top 3 de estaciones por salidas de los últimos 7 días (KPI top 3)
  Dado salidas por `estacionOrigenId` en los últimos 7 días: ST-01 con 3, ST-06 con 2, ST-03 con 1 y ST-02 con 1 hace 10 días
  Cuando u5 hace `GET /panel`
  Entonces el top 3 es ST-01 (3), ST-06 (2), ST-03 (1), en ese orden, sin ST-02

CA9
Escenario: el top 3 se limita a tres estaciones (KPI top 3)
  Dado salidas en los últimos 7 días desde ST-01 (4), ST-06 (3), ST-03 (2) y ST-04 (1)
  Cuando u5 hace `GET /panel`
  Entonces el top 3 contiene solo ST-01, ST-06 y ST-03

CA10
Escenario: un USUARIO no ve el panel
  Dado que u1 es `USUARIO`
  Cuando u1 hace `GET /panel`
  Entonces la respuesta es 409 o 422 con `{ "code": "ROL_NO_AUTORIZADO" }`

CA11
Escenario: un OPERARIO no ve el panel
  Dado que u4 es `OPERARIO`
  Cuando u4 hace `GET /panel`
  Entonces la respuesta es 409 o 422 con `{ "code": "ROL_NO_AUTORIZADO" }`

CA12 (UI)
Escenario: la pantalla muestra los indicadores del día
  Dado que el selector de usuario de demo está en u5 y u1 ha desbloqueado B-001 hoy (disponibilidad 98,7 %, 1 viaje, 0 céntimos, 1 incidencia abierta `GRAVE`)
  Cuando u5 abre la pantalla del panel
  Entonces ve el título "Panel de flota · hoy 01/12" y los indicadores "Disponibilidad 98,7 %", "Viajes hoy 1", "Ingresos 0,00 €" e "Incidencias 1 (1 grave)"

CA13 (UI)
Escenario: la pantalla muestra el top de estaciones
  Dado que u5 abre el panel con salidas de los últimos 7 días desde ST-01 (3), ST-06 (2) y ST-03 (1)
  Cuando se carga el panel
  Entonces ve "Top salidas (7 d)" con las estaciones en orden: "ST-01 Ágora", "ST-06 Área Deportiva" y "ST-03 ETSINF"

## Notas y preguntas abiertas para la puerta 1

- Reporte desde la pantalla: el wireframe no dibuja un formulario para reportar, por lo que US-26 y US-27 son solo API (sin criterios de UI).
- Botón para resolver: el wireframe solo dibuja "Tomar" (`ABIERTA` a `EN_REPARACION`). No se añade botón "Resolver" porque la épica no lo muestra; la resolución (US-31) queda solo en API. Decidir si se quiere en la UI.
- "Anula la reserva" (R5): E2 solo define `ACTIVA`, `CONSUMIDA` y `CADUCADA`. Las historias exigen que deje de estar `ACTIVA`; el estado exacto queda para la spec.
- Rutas no definidas por la épica: la de cambio de estado de una incidencia (R8/R9). Las historias dicen "la pasa a" y la ruta se fija en la spec.
- Sin orden definido entre reglas de reporte (R1 a R4) si fallan varias a la vez; no hay CA que lo fije.
- Ventana "últimos 7 días" del top 3 y denominador 0 de la disponibilidad (todos averiados): la épica no los precisa. Los CA usan casos claramente dentro o fuera de la ventana y no cubren el denominador 0.
- Nombre de ST-06 en el CA13: se usa el de E1 ("Área Deportiva"), no el abreviado del wireframe ("Deportes").
- `ROL_NO_AUTORIZADO` al ver la pantalla con un rol que no corresponde no tiene CA de UI; solo se cubre en API.
