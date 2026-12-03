Parte de la épica E2

Épica: docs/epicas/E2.md

## Criterios de aceptación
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
