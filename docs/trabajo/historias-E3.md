# Historias de E3 · Tarifas, bonos y penalizaciones

Épica de origen: E3 (`docs/epicas/E3.md`). Rol: `USUARIO` (E0). Contexto: E0 (usuarios semilla), E1 (flota) y E2 (préstamos; `minutos`, `excedido`, bloqueo).

Salvo que se diga otra cosa, el reloj está fijado en **martes 1-dic-2026 (Europe/Madrid)**. u1 no tiene bono, u2 tiene `BONO_PLUS` del 15-nov al 14-dic y u3 tiene `BONO_BASICO` del 1 al 30-nov (caducado). Salvo que se diga lo contrario, no hay otros cargos ese día. Las rutas van bajo el prefijo `/api`; el usuario de demo se identifica con la cabecera `X-Usuario-Id`. Los errores de negocio devuelven 409 o 422 con `{ code, message }`. Importes en céntimos. Pagos reales fuera de alcance: el cargo solo se registra en el préstamo.

## [US-19] Calcular el importe del préstamo al devolver

Épica: E3
Como USUARIO quiero conocer el importe de mi viaje al devolver el vehículo para saber cuánto me cuesta.

CA1
Escenario: bici dentro de los 30 minutos gratis (R1)
  Dado que u1 tiene un préstamo de bici con `minutos` = 30
  Cuando u1 devuelve el vehículo
  Entonces el préstamo queda con `importeCent` = 0, `recargoCent` = 0 y `bonoAplicado` = null

CA2
Escenario: primer bloque de bici (R1)
  Dado que u1 tiene un préstamo de bici con `minutos` = 31
  Cuando u1 devuelve el vehículo
  Entonces `importeCent` = 50

CA3
Escenario: varios bloques de bici (R1)
  Dado que u1 tiene un préstamo de bici con `minutos` = 46
  Cuando u1 devuelve el vehículo
  Entonces `importeCent` = 100 (16 minutos extra = 2 bloques de 15 min)

CA4
Escenario: los segundos se redondean hacia arriba antes de tarificar (R1)
  Dado que u1 tiene un préstamo de bici de 30 min 01 s
  Cuando u1 devuelve el vehículo
  Entonces `minutos` = 31 e `importeCent` = 50

CA5
Escenario: patinete (R1)
  Dado que u1 tiene un préstamo de patinete con `minutos` = 10
  Cuando u1 devuelve el vehículo
  Entonces `importeCent` = 200 (50 de desbloqueo + 10 x 15)

## [US-20] Aplicar el bono vigente al inicio del préstamo

Épica: E3
Como USUARIO quiero que mi bono rebaje el importe de mis viajes para aprovechar su ventaja de tarifa.

CA1
Escenario: Bono Plus en bici (R1, R2)
  Dado que u2 tiene un préstamo de bici con `minutos` = 90
  Cuando u2 devuelve el vehículo
  Entonces `importeCent` = 100 (60 min gratis, 30 extra = 2 bloques) y `bonoAplicado` = "PLUS"

CA2
Escenario: Bono Plus en patinete (R1)
  Dado que u2 tiene un préstamo de patinete con `minutos` = 10
  Cuando u2 devuelve el vehículo
  Entonces `importeCent` = 100 (200 x 50 %) y `bonoAplicado` = "PLUS"

CA3
Escenario: Bono Básico en bici
  Dado un usuario con `BONO_BASICO` vigente y un préstamo de bici con `minutos` = 60
  Cuando devuelve el vehículo
  Entonces `importeCent` = 0 y `bonoAplicado` = "BASICO"

CA4
Escenario: Bono Básico no cambia el patinete
  Dado un usuario con `BONO_BASICO` vigente y un préstamo de patinete con `minutos` = 10
  Cuando devuelve el vehículo
  Entonces `importeCent` = 200

CA5
Escenario: bono caducado (R2)
  Dado que u3 tiene un préstamo de bici con `minutos` = 60 y su bono acabó el 30-nov
  Cuando u3 devuelve el vehículo
  Entonces `importeCent` = 100 y `bonoAplicado` = null

CA6
Escenario: manda el bono vigente al inicio, no a la devolución (R2)
  Dado que u2 inicia un préstamo de bici el 14-dic a las 23:50 y lo devuelve el 15-dic con `minutos` = 90, y su `BONO_PLUS` acaba el 14-dic
  Cuando u2 devuelve el vehículo
  Entonces `importeCent` = 100 y `bonoAplicado` = "PLUS"

CA7
Escenario: el bono cubre desde `desde` hasta `hasta`, ambos incluidos (R2)
  Dado que u2 inicia un préstamo de bici el 15-nov (`desde`) con `minutos` = 90
  Cuando u2 devuelve el vehículo
  Entonces `bonoAplicado` = "PLUS"

CA8
Escenario: redondeo del descuento al céntimo, `.5` hacia arriba (R1)
  Dado un usuario con `BONO_PLUS` y un patinete con `minutos` = 11 (importe sin bono 215)
  Cuando devuelve el vehículo
  Entonces `importeCent` = 108

## [US-21] Limitar el cobro al tope diario

Épica: E3
Como USUARIO quiero no pagar más de 6,00 € al día en tarifas para tener un gasto máximo conocido.

CA1
Escenario: el importe se limita a lo que falta hasta el tope (R3)
  Dado que u1 ya pagó 500 hoy y devuelve un patinete de 10 min (200 sin tope)
  Cuando u1 devuelve el vehículo
  Entonces `importeCent` = 100

CA2
Escenario: tope ya alcanzado (R3)
  Dado que u1 ya pagó 600 hoy
  Cuando u1 devuelve una bici de 46 min
  Entonces `importeCent` = 0

CA3
Escenario: cuenta el día de la devolución (R3)
  Dado que u1 pagó 600 el 1-dic y devuelve el 2-dic a las 00:10 un préstamo iniciado el 1-dic a las 23:50 (bici, 46 min)
  Cuando u1 devuelve el vehículo
  Entonces `importeCent` = 100

CA4 (UI)
Escenario: "Mi cuenta" muestra el total pagado hoy (R9)
  Dado que u1 ha pagado 500 hoy
  Cuando u1 abre "Mi cuenta"
  Entonces ve el texto "Hoy has pagado 5,00 € de 6,00 € (tope diario)"

## [US-22] Aplicar el recargo por exceso de uso

Épica: E3
Como USUARIO quiero conocer el recargo si me llevo el vehículo más de 4 horas para entender el coste final.

CA1
Escenario: recargo sobre el importe topado (R4)
  Dado que u1 devuelve una bici con `minutos` = 260 (`excedido`)
  Cuando u1 devuelve el vehículo
  Entonces `importeCent` = 600, `recargoCent` = 500 y `totalCent` = 1100

CA2
Escenario: el recargo no cuenta para el tope (R4)
  Dado que u1 ya devolvió hoy un préstamo `excedido` de bici con `importeCent` = 600 (tope de tarifas alcanzado) y `recargoCent` = 500, de modo que las tarifas de hoy suman 600 y el recargo no se suma a ese total
  Y u1 tiene hoy un segundo préstamo de patinete con `minutos` = 10 (200 sin tope)
  Cuando u1 devuelve el patinete el mismo día
  Entonces `importeCent` = 0 y `recargoCent` = 0, porque las tarifas de hoy ya suman 600 (el tope) y el recargo de 500 no cuenta para él

CA3
Escenario: sin exceso no hay recargo (R4)
  Dado que u1 devuelve una bici con `minutos` = 46
  Cuando u1 devuelve el vehículo
  Entonces `recargoCent` = 0

## [US-23] Bloquear al usuario por excesos repetidos

Épica: E3
Como USUARIO quiero saber cuándo quedo bloqueado por excesos de uso para evitar penalizaciones.

CA1
Escenario: dos excesos en 30 días bloquean 7 días (R5)
  Dado que u3 tuvo préstamos `excedido` el 2-nov y el 20-nov (18 días de diferencia, dentro de la ventana de 30 días)
  Cuando se calcula su bloqueo
  Entonces u3 está bloqueada durante 7 días contados desde la hora del segundo exceso, es decir, hasta el 27-nov a la misma hora del 20-nov

CA2
Escenario: el bloqueo impide desbloquear (R5, E2 R3)
  Dado el estado de CA1 y el reloj en el 25-nov
  Cuando u3 hace `POST /vehiculos/B-003/desbloquear`
  Entonces la respuesta es 409 o 422 con `{ "code": "USUARIO_BLOQUEADO" }`

CA3
Escenario: un solo exceso no bloquea (R5)
  Dado que u1 tiene un único préstamo `excedido` en los últimos 30 días
  Cuando se calcula su bloqueo
  Entonces u1 no está bloqueada

CA4
Escenario: dos excesos separados más de 30 días no bloquean (R5)
  Dado que u1 tuvo préstamos `excedido` el 1-oct y el 1-dic
  Cuando se calcula su bloqueo
  Entonces u1 no está bloqueada

CA5 (UI)
Escenario: aviso de exceso en "Mi cuenta"
  Dado que u1 tiene 1 préstamo `excedido` en los últimos 30 días
  Cuando u1 abre "Mi cuenta"
  Entonces ve el aviso "Llevas 1 exceso de uso en los últimos 30 días. Al segundo: 7 días bloqueada."

## [US-24] Contratar un bono

Épica: E3
Como USUARIO quiero contratar un bono para pagar menos en mis viajes diarios.

CA1
Escenario: contratación correcta (R6)
  Dado que u1 no tiene bono
  Cuando u1 hace `POST /usuarios/u1/bonos` con `{ "tipo": "PLUS", "desde": "2026-12-01" }`
  Entonces la respuesta es 201 y el bono tiene `desde` 2026-12-01 y `hasta` 2026-12-30

CA2
Escenario: fecha anterior a hoy (R6)
  Dado que u1 no tiene bono
  Cuando u1 hace `POST /usuarios/u1/bonos` con `{ "tipo": "PLUS", "desde": "2026-11-30" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "FECHA_NO_PERMITIDA" }`

CA3
Escenario: bono solapado con uno vigente (R7)
  Dado que u2 tiene `BONO_PLUS` hasta el 14-dic
  Cuando u2 hace `POST /usuarios/u2/bonos` con `{ "tipo": "BASICO", "desde": "2026-12-10" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "BONO_YA_ACTIVO" }`

CA4
Escenario: bono vigente al contratar (R7)
  Dado que u2 tiene `BONO_PLUS` vigente hoy
  Cuando u2 hace `POST /usuarios/u2/bonos` con `{ "tipo": "BASICO", "desde": "2026-12-01" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "BONO_YA_ACTIVO" }`

CA5
Escenario: contratar el bono de otro usuario (R8)
  Dado que la cabecera `X-Usuario-Id` es u1
  Cuando u1 hace `POST /usuarios/u2/bonos` con `{ "tipo": "BASICO", "desde": "2026-12-01" }`
  Entonces la respuesta es 409 o 422 con `{ "code": "NO_ES_TITULAR" }`

CA6 (UI)
Escenario: "Mi cuenta" muestra el bono y permite contratar
  Dado que u1 no tiene bono
  Cuando u1 abre "Mi cuenta"
  Entonces ve "Bono: ninguno" y el botón "Contratar bono"; al contratar `BONO_PLUS` desde el 1-dic ve el bono con su fecha de fin 30-dic

## [US-25] Consultar mi cuenta

Épica: E3
Como USUARIO quiero ver mi viaje en curso, mi bono, mis cargos del día, mi historial y mi bloqueo para controlar mi gasto y mi estado.

CA1
Escenario: contenido de la cuenta propia (R9)
  Dado que u1 ha pagado 500 hoy, no tiene bono y tiene préstamos finalizados
  Cuando u1 consulta su cuenta
  Entonces la respuesta es 200 e incluye el bono (ninguno), el total pagado hoy (500), el historial de préstamos con sus importes y el viaje en curso si lo hay

CA2
Escenario: cuenta con bloqueo (R9)
  Dado que u3 está bloqueada hasta el 27-nov y el reloj está en el 25-nov
  Cuando u3 consulta su cuenta
  Entonces la respuesta incluye el bloqueo con su fecha de fin

CA3
Escenario: cuenta sin bloqueo (R9)
  Dado que u1 no está bloqueada
  Cuando u1 consulta su cuenta
  Entonces la respuesta no incluye bloqueo

CA4
Escenario: consultar la cuenta de otro usuario (R8)
  Dado que la cabecera `X-Usuario-Id` es u1
  Cuando u1 consulta la cuenta de u2
  Entonces la respuesta es 409 o 422 con `{ "code": "NO_ES_TITULAR" }`

CA5 (UI)
Escenario: la pantalla muestra el bloqueo y su fecha de fin (R9)
  Dado que u3 está bloqueada hasta el 27-nov y el reloj está en el 25-nov
  Cuando u3 abre "Mi cuenta"
  Entonces ve el aviso de bloqueo con la fecha de fin 27-nov

CA6 (UI)
Escenario: la pantalla muestra el viaje en curso
  Dado que u1 tiene un préstamo en curso
  Cuando u1 abre "Mi cuenta"
  Entonces ve el viaje en curso con su código de préstamo y el vehículo

CA7 (UI)
Escenario: el historial muestra el importe del viaje
  Dado que u1 devolvió la bici B-014 de Ágora a ETSA el lunes 23-nov (fecha de devolución en Europe/Madrid), con `importeCent` = 100 y 46 minutos
  Cuando u1 abre "Mi cuenta"
  Entonces en la sección "HISTORIAL" ve una fila con el código del préstamo, "B-014", "Ágora → ETSA", la fecha de devolución con formato "lun 23/11" y "1,00 €"
