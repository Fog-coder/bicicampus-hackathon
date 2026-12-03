# Historias de E2 · Préstamo y devolución

Épica de origen: E2 (`docs/epicas/E2.md`). Rol: `USUARIO` (E0). Contexto: E0 (usuarios semilla) y E1 (estaciones y flota).

Salvo que se diga otra cosa, el reloj está fijado en **martes 1-dic-2026, 09:10 (Europe/Madrid)** con el estado semilla de E1. Las rutas van bajo el prefijo `/api`. Los errores de negocio devuelven 409 o 422 con `{ code, message }`.

## [US-6] Reservar un vehículo

Épica: E2
Como USUARIO quiero reservar un vehículo durante 10 minutos para tenerlo asegurado hasta llegar a la estación.

CA1
Escenario: reserva correcta de un patinete
  Dado que u1 no tiene reserva ni préstamo en curso y P-002 está DISPONIBLE con batería 96 %
  Cuando u1 hace `POST /vehiculos/P-002/reservar`
  Entonces la respuesta es 201, existe una Reserva ACTIVA de u1 sobre P-002 con creadaEn 09:10 y expiraEn 09:20, y P-002 pasa a RESERVADO

CA2
Escenario: fuera del horario de servicio (R1)
  Dado el reloj a las 22:05 y B-003 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-003/reservar`
  Entonces la respuesta es 409 o 422 con `{ "code": "FUERA_DE_SERVICIO" }`

CA3
Escenario: antes de abrir el servicio (R1)
  Dado el reloj a las 06:59 y B-003 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-003/reservar`
  Entonces la respuesta es 409 o 422 con `{ "code": "FUERA_DE_SERVICIO" }`

CA4
Escenario: límites del horario de servicio (R1)
  Dado el reloj a las 07:00 y B-003 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-003/reservar`
  Entonces la respuesta es 201

CA5
Escenario: vehículo averiado (R2)
  Dado B-060 en estado AVERIADO
  Cuando u2 hace `POST /vehiculos/B-060/reservar`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

CA6
Escenario: vehículo ya reservado por otra persona (R2)
  Dado que u1 tiene P-003 RESERVADO
  Cuando u2 hace `POST /vehiculos/P-003/reservar`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

CA7
Escenario: usuario bloqueado (R3)
  Dado un usuario bloqueado por excesos de uso (E3) y B-002 DISPONIBLE
  Cuando ese usuario hace `POST /vehiculos/B-002/reservar`
  Entonces la respuesta es 409 o 422 con `{ "code": "USUARIO_BLOQUEADO" }`

CA8
Escenario: ya tiene un préstamo en curso (R4)
  Dado que u1 tiene B-001 en préstamo EN_CURSO y B-002 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-002/reservar`
  Entonces la respuesta es 409 o 422 con `{ "code": "PRESTAMO_ACTIVO" }`

CA9
Escenario: ya tiene una reserva activa (R4)
  Dado que u1 tiene P-002 RESERVADO y B-002 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-002/reservar`
  Entonces la respuesta es 409 o 422 con `{ "code": "PRESTAMO_ACTIVO" }`

CA10
Escenario: patinete con batería insuficiente (R5)
  Dado P-018 DISPONIBLE con batería 19 %
  Cuando u1 hace `POST /vehiculos/P-018/reservar`
  Entonces la respuesta es 409 o 422 con `{ "code": "BATERIA_INSUFICIENTE" }`

CA11
Escenario: patinete con batería en el límite (R5)
  Dado P-017 DISPONIBLE con batería 20 %
  Cuando u1 hace `POST /vehiculos/P-017/reservar`
  Entonces la respuesta es 201

CA12
Escenario: la bici no tiene requisito de batería (R5)
  Dado B-001 DISPONIBLE y sin valor de batería
  Cuando u1 hace `POST /vehiculos/B-001/reservar`
  Entonces la respuesta es 201

CA13
Escenario: con varias reglas incumplidas se devuelve la primera de la tabla
  Dado el reloj a las 22:05, B-060 AVERIADO y u1 con un préstamo en curso
  Cuando u1 hace `POST /vehiculos/B-060/reservar`
  Entonces el código es `FUERA_DE_SERVICIO` (R1 antes que R2 y R4)

CA14
Escenario: orden entre R2, R3, R4 y R5
  Dado un usuario bloqueado con un préstamo en curso y P-018 (batería 19 %) RESERVADO por otra persona
  Cuando ese usuario hace `POST /vehiculos/P-018/reservar`
  Entonces el código es `VEHICULO_NO_DISPONIBLE` (R2 antes que R3, R4 y R5)

CA15
Escenario: a las 22:00 en punto el servicio ya está cerrado
  Dado el reloj a las 22:00 y B-003 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-003/reservar`
  Entonces el código es `FUERA_DE_SERVICIO` (el horario es [07:00, 22:00))

## [US-7] Desbloquear un vehículo e iniciar el préstamo

Épica: E2
Como USUARIO quiero desbloquear un vehículo, con o sin reserva previa, para empezar mi viaje.

CA1
Escenario: desbloqueo directo desde DISPONIBLE (caso feliz)
  Dado B-001 DISPONIBLE en "ST-01" y que u1 no tiene reserva ni préstamo en curso
  Cuando u1 hace `POST /vehiculos/B-001/desbloquear`
  Entonces la respuesta es 201 con un código de préstamo `BC-` más 4 caracteres alfanuméricos en mayúsculas, B-001 pasa a EN_USO y el Prestamo queda EN_CURSO con inicio 09:10, estacionOrigenId "ST-01", estacionDestinoId null, fin null y excedido false

CA2
Escenario: desbloquear la propia reserva
  Dado que u1 tiene P-002 RESERVADO con reserva ACTIVA hasta las 09:20 y el reloj a las 09:15
  Cuando u1 hace `POST /vehiculos/P-002/desbloquear`
  Entonces la respuesta es 201, se crea el Prestamo EN_CURSO, P-002 pasa a EN_USO y la Reserva pasa a CONSUMIDA

CA3
Escenario: desbloquear un vehículo reservado por otra persona (R2)
  Dado que u1 tiene P-003 RESERVADO
  Cuando u2 hace `POST /vehiculos/P-003/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

CA4
Escenario: vehículo averiado (R2)
  Dado B-060 en estado AVERIADO
  Cuando u2 hace `POST /vehiculos/B-060/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

CA5
Escenario: vehículo en uso (R2)
  Dado B-001 EN_USO por u1
  Cuando u2 hace `POST /vehiculos/B-001/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

CA6
Escenario: fuera del horario de servicio (R1)
  Dado el reloj a las 22:05 y B-003 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-003/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "FUERA_DE_SERVICIO" }`

CA7
Escenario: usuario bloqueado (R3)
  Dado un usuario bloqueado por excesos de uso (E3) y B-002 DISPONIBLE
  Cuando ese usuario hace `POST /vehiculos/B-002/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "USUARIO_BLOQUEADO" }`

CA8
Escenario: ya tiene un préstamo en curso (R4)
  Dado que u1 tiene B-001 en préstamo EN_CURSO y B-002 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-002/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "PRESTAMO_ACTIVO" }`

CA9
Escenario: ya tiene otra reserva activa (R4)
  Dado que u1 tiene P-002 RESERVADO y B-002 DISPONIBLE
  Cuando u1 hace `POST /vehiculos/B-002/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "PRESTAMO_ACTIVO" }`

CA10
Escenario: patinete con batería insuficiente (R5)
  Dado P-018 DISPONIBLE con batería 19 %
  Cuando u1 hace `POST /vehiculos/P-018/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "BATERIA_INSUFICIENTE" }`

CA11
Escenario: patinete con batería en el límite (R5)
  Dado P-017 DISPONIBLE con batería 20 %
  Cuando u1 hace `POST /vehiculos/P-017/desbloquear`
  Entonces la respuesta es 201

CA12
Escenario: reserva caducada (R6)
  Dado que u1 reservó P-002 a las 09:10 (expiraEn 09:20) y el reloj está a las 09:21
  Cuando u1 hace `POST /vehiculos/P-002/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "RESERVA_CADUCADA" }`

CA13
Escenario: con varias reglas incumplidas se devuelve la primera de la tabla
  Dado el reloj a las 22:05 y u1 con un préstamo en curso
  Cuando u1 hace `POST /vehiculos/P-018/desbloquear`
  Entonces el código es `FUERA_DE_SERVICIO` (R1 antes que R4 y R5)

CA14
Escenario: el código de préstamo es único
  Dado dos desbloqueos correctos de usuarios distintos
  Cuando se crean los dos préstamos
  Entonces sus códigos `BC-XXXX` son distintos

CA15
Escenario: desbloquear tras el mantenimiento (R6)
  Dado que el mantenimiento de las 09:21 ha caducado la reserva de u1 sobre P-002 y P-002 está DISPONIBLE
  Cuando u1 hace `POST /vehiculos/P-002/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "RESERVA_CADUCADA" }` y no se crea ningún Prestamo

CA16
Escenario: control, tras caducar otra persona reserva el vehículo (R2)
  Dado que la reserva de u1 sobre P-002 está CADUCADA y u2 ha reservado después P-002
  Cuando u1 hace `POST /vehiculos/P-002/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "VEHICULO_NO_DISPONIBLE" }` (no `RESERVA_CADUCADA`) y u2 sí puede desbloquearlo (201)

CA17
Escenario: control, tras caducar otra persona usa el vehículo (R6)
  Dado que la reserva de u1 sobre P-002 está CADUCADA, P-002 está DISPONIBLE y u2 tiene un Prestamo FINALIZADO sobre P-002 con inicio 09:21 (posterior a la expiraEn 09:20) y el reloj a las 09:25
  Cuando u1 hace `POST /vehiculos/P-002/desbloquear`
  Entonces la respuesta es 201 (no `RESERVA_CADUCADA`) y se crea el Prestamo de u1

## [US-8] Caducar reservas con el proceso de mantenimiento

Épica: E2
Como USUARIO quiero que una reserva que no desbloqueo caduque a los 10 minutos para que el vehículo vuelva a estar disponible para otras personas.

CA1
Escenario: la reserva caducada libera el vehículo (R6)
  Dado que u1 reservó P-002 a las 09:10 (expiraEn 09:20)
  Cuando a las 09:21 se ejecuta el proceso de mantenimiento con el reloj inyectado
  Entonces P-002 vuelve a DISPONIBLE y la Reserva pasa a CADUCADA

CA2
Escenario: desbloquear tras la caducidad (R6)
  Dado que el proceso de mantenimiento de las 09:21 ha caducado la reserva de u1 sobre P-002
  Cuando u1 hace `POST /vehiculos/P-002/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "RESERVA_CADUCADA" }`

CA3
Escenario: una reserva vigente no caduca
  Dado que u1 reservó P-002 a las 09:10 (expiraEn 09:20)
  Cuando a las 09:19 se ejecuta el proceso de mantenimiento
  Entonces P-002 sigue RESERVADO y la Reserva sigue ACTIVA

CA4
Escenario: una reserva consumida no se toca
  Dado que u1 desbloqueó P-002 a las 09:15 desde su reserva
  Cuando a las 09:21 se ejecuta el proceso de mantenimiento
  Entonces P-002 sigue EN_USO y la Reserva sigue CONSUMIDA

CA5
Escenario: tras caducar, otra persona puede reservar
  Dado que el proceso de mantenimiento de las 09:21 ha caducado la reserva de u1 sobre P-002
  Cuando u2 hace `POST /vehiculos/P-002/reservar`
  Entonces la respuesta es 201

## [US-9] Devolver un vehículo en una estación

Épica: E2
Como USUARIO quiero devolver mi vehículo en una estación con un dock libre para terminar el préstamo.

CA1
Escenario: devolución correcta (R10)
  Dado que u1 desbloqueó B-001 a las 09:10 y el reloj está a las 09:50
  Cuando u1 hace `POST /prestamos/:id/devolver` con `{ "estacionId": "ST-05" }`
  Entonces la respuesta es 200, el Prestamo pasa a FINALIZADO con minutos 40, estacionDestinoId "ST-05" y fin 09:50, y B-001 queda DISPONIBLE en "ST-05"

CA2
Escenario: los minutos se redondean hacia arriba (R10)
  Dado un préstamo iniciado a las 09:10:00 y el reloj a las 09:50:30
  Cuando el titular lo devuelve en una estación activa con dock libre
  Entonces minutos es 41

CA3
Escenario: otro usuario no puede devolver (R7)
  Dado un préstamo EN_CURSO de u1
  Cuando u2 hace `POST /prestamos/:id/devolver` con `{ "estacionId": "ST-05" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "NO_ES_TITULAR" }` y el préstamo sigue EN_CURSO

CA4
Escenario: estación en obras (R8)
  Dado un préstamo EN_CURSO de u1 y "ST-09" con activa = false
  Cuando u1 devuelve con `{ "estacionId": "ST-09" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "ESTACION_NO_OPERATIVA" }`

CA5
Escenario: estación inexistente (R8)
  Dado un préstamo EN_CURSO de u1
  Cuando u1 devuelve con `{ "estacionId": "ST-99" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "ESTACION_NO_OPERATIVA" }`

CA6
Escenario: estación sin docks libres (R9)
  Dado un préstamo EN_CURSO de u1 y "ST-07" al máximo de capacidad (12 vehículos)
  Cuando u1 devuelve con `{ "estacionId": "ST-07" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "ESTACION_LLENA" }` y el préstamo sigue EN_CURSO

CA7
Escenario: orden entre R7, R8 y R9
  Dado un préstamo EN_CURSO de u1
  Cuando u2 devuelve con `{ "estacionId": "ST-09" }`
  Entonces el código es `NO_ES_TITULAR` (R7 antes que R8)

CA8
Escenario: devolver después del cierre del servicio
  Dado un préstamo EN_CURSO de u1 y el reloj a las 22:30
  Cuando u1 lo devuelve en una estación activa con dock libre
  Entonces la respuesta es 200 y el préstamo queda FINALIZADO

CA9
Escenario: al devolver, el usuario queda libre para otro préstamo (R10)
  Dado que u1 acaba de devolver B-001
  Cuando u1 hace `POST /vehiculos/B-002/reservar`
  Entonces la respuesta es 201

CA10
Escenario: entrada inválida
  Dado un préstamo EN_CURSO de u1
  Cuando u1 hace `POST /prestamos/:id/devolver` sin `estacionId`
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` (decisión de equipo: la épica no define código)

## [US-10] Descontar batería y marcar exceso al devolver

Épica: E2
Como USUARIO quiero que al devolver se refleje el uso real del patinete y la duración del préstamo para que el estado de la flota y el control de excesos sean correctos.

CA1
Escenario: la batería del patinete baja con el uso (R11)
  Dado que u1 desbloqueó P-017 (batería 20 %) a las 09:10 y el reloj está a las 09:20
  Cuando u1 lo devuelve en una estación activa con dock libre
  Entonces minutos es 10 y la batería de P-017 es 17 % (20 − ⌊10/3⌋)

CA2
Escenario: el descuento usa la parte entera (R11)
  Dado un patinete con batería 50 % y un préstamo de 8 minutos
  Cuando el titular lo devuelve
  Entonces su batería es 48 %

CA3
Escenario: la batería no baja de 0 (R11)
  Dado un patinete con batería 2 % y un préstamo de 30 minutos
  Cuando el titular lo devuelve
  Entonces su batería es 0 %

CA4
Escenario: la bici no cambia de batería (R11)
  Dado B-001 en un préstamo de 40 minutos
  Cuando u1 la devuelve
  Entonces B-001 sigue sin valor de batería

CA5
Escenario: préstamo que supera las 4 h (R12)
  Dado que u1 desbloqueó un vehículo a las 09:10 y el reloj está a las 13:30
  Cuando u1 lo devuelve en una estación activa con dock libre
  Entonces la respuesta es 200 y el Prestamo tiene excedido = true (4 h 20 min)

CA6
Escenario: préstamo de exactamente 4 h no se excede (R12)
  Dado que u1 desbloqueó un vehículo a las 09:10 y el reloj está a las 13:10
  Cuando u1 lo devuelve en una estación activa con dock libre
  Entonces el Prestamo tiene excedido = false

CA7
Escenario: préstamo corto no se excede (R12)
  Dado un préstamo de 40 minutos
  Cuando el titular lo devuelve
  Entonces excedido = false

CA8
Escenario: el mantenimiento marca el exceso sin esperar a la devolución (R12)
  Dado que u1 tiene un préstamo EN_CURSO iniciado a las 09:10
  Cuando a las 13:30 se ejecuta el proceso de mantenimiento con el reloj inyectado
  Entonces el Prestamo sigue EN_CURSO y tiene excedido = true

CA9
Escenario: el mantenimiento no marca un préstamo dentro del límite (R12)
  Dado que u1 tiene un préstamo EN_CURSO iniciado a las 09:10
  Cuando a las 13:00 se ejecuta el proceso de mantenimiento
  Entonces el Prestamo tiene excedido = false

## [US-11] Reservar, desbloquear y devolver desde la pantalla

Épica: E2
Como USUARIO quiero una pantalla con las acciones sobre un vehículo y mi préstamo en curso para reservar, desbloquear y devolver sin usar la API.

Solo criterios de UI (`## Wireframe orientativo` de E2). Los datos y errores salen de las historias de API US-6, US-7 y US-9; no hay endpoints nuevos.

CA1
Escenario: ficha del vehículo con acciones (datos de US-6 CA1)
  Dado los datos semilla y P-004 DISPONIBLE en "Ágora" con batería 88 %
  Cuando el usuario abre la ficha de P-004
  Entonces ve "P-004", "Patinete", "Ágora", "batería 88 %", el estado "DISPONIBLE" y los botones "Reservar 10 min" y "Desbloquear"

CA2
Escenario: reservar desde la pantalla (datos de US-6 CA1)
  Dado P-002 DISPONIBLE y que `POST /vehiculos/P-002/reservar` responde 201
  Cuando el usuario pulsa "Reservar 10 min" en la ficha de P-002
  Entonces la pantalla llama a `POST /vehiculos/P-002/reservar` y muestra el estado "RESERVADO"

CA3
Escenario: desbloquear desde la pantalla y ver el préstamo (datos de US-7 CA1)
  Dado B-001 DISPONIBLE en "Ágora" y que `POST /vehiculos/B-001/desbloquear` responde 201 con el código "BC-7K3Q"
  Cuando el usuario pulsa "Desbloquear" en la ficha de B-001
  Entonces ve el bloque "Tu préstamo BC-7K3Q" con "B-001 · desde Ágora"

CA4
Escenario: error de batería insuficiente (datos de US-6 CA10 y US-7 CA10)
  Dado P-018 con batería 19 % y que la API responde con `{ "code": "BATERIA_INSUFICIENTE" }`
  Cuando el usuario pulsa "Desbloquear" en la ficha de P-018
  Entonces ve el aviso "Este patinete no tiene batería suficiente (BATERIA_INSUFICIENTE)" y no aparece el bloque "Tu préstamo"

CA5
Escenario: bloque del préstamo en curso con cronómetro
  Dado un préstamo EN_CURSO de u1 con código "BC-7K3Q" sobre B-001 iniciado en "Ágora" hace 23 min 41 s
  Cuando el usuario abre la pantalla
  Entonces ve "Tu préstamo BC-7K3Q", "B-001 · desde Ágora", el tiempo transcurrido "00:23:41", el selector "Devolver en" y el botón "Devolver"

CA6
Escenario: selector de estación de devolución (datos de US-9)
  Dado los datos semilla
  Cuando el usuario despliega el selector "Devolver en"
  Entonces ve las 8 estaciones activas y no ve "Cubos (en obras)"

CA7
Escenario: devolver desde la pantalla (datos de US-9 CA1)
  Dado un préstamo EN_CURSO de B-001 y que `POST /prestamos/:id/devolver` con `{ "estacionId": "ST-05" }` responde 200 con minutos 40
  Cuando el usuario elige "Devolver en" la estación "ST-05" y pulsa "Devolver"
  Entonces la pantalla llama a esa ruta y el bloque "Tu préstamo" desaparece

CA8
Escenario: error al devolver en una estación llena (datos de US-9 CA6)
  Dado un préstamo EN_CURSO y que la API responde `{ "code": "ESTACION_LLENA" }`
  Cuando el usuario pulsa "Devolver"
  Entonces ve el código "ESTACION_LLENA" en un aviso y el bloque "Tu préstamo" sigue visible
