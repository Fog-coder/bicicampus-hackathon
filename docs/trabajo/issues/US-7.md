Parte de la épica E2

Épica: docs/epicas/E2.md

## Criterios de aceptación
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
