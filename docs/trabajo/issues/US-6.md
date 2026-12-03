Parte de la épica E2

Épica: docs/epicas/E2.md

## Criterios de aceptación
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
