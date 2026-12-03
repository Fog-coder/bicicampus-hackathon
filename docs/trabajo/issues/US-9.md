Parte de la épica E2

Épica: docs/epicas/E2.md

## Criterios de aceptación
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
