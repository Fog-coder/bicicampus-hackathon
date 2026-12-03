# Historias de CR1 · Zonas y devolución libre

Origen: `docs/epicas/CR1.md` (publicado el día 2, 17:45). Épicas afectadas: E1, E2 y E3 (`docs/epicas/`). Roles (E0): `USUARIO`, `OPERARIO` (u4), `GESTOR` (u5).

Salvo que se diga otra cosa, el reloj está fijado en **martes 1-dic-2026, 09:50 (Europe/Madrid)** con el estado semilla de E1 más las zonas Z-01, Z-02 y Z-03 de C1. Las rutas van bajo `/api`; el usuario se identifica con `X-Usuario-Id` (decisión de equipo). Los errores de negocio devuelven HTTP 409 con `{ code, message }` (decisión de equipo). El CR no trae `## Wireframe orientativo`, así que no hay criterios de UI.

Resumen del impacto:

| Historia | Tipo | Issue / spec afectada |
|---|---|---|
| US-12 Crear zonas | nueva | specs nueva `zonas` (no existe ninguna spec) |
| US-13 Devolver un patinete en zona libre | modifica US-9 | issue #46; spec `devolucion-vehiculo` |
| US-14 Excluir de disponibilidad y de reserva los patinetes fuera de estación | modifica US-1, US-6 y US-7 | issues #43 y #44 (US-6, US-7), issue de US-1 (no consta en `docs/`); specs `estaciones-disponibilidad`, `reserva-vehiculo`, `desbloqueo-vehiculo` |
| US-15 Ver y filtrar en el catálogo los patinetes fuera de estación | modifica US-3 | issue #26; spec `busqueda-vehiculos` |
| US-16 Cobrar el recargo de devolución libre | nueva | E3 aún sin historias ni spec; depende de la tarifa de E3 R1 |
| US-17 Recoger un vehículo y devolverlo a una estación | nueva | spec nueva `recogida-vehiculo`; reutiliza E2 R8-R9 de `devolucion-vehiculo` |

Tests que dejan de ser válidos: US-9 CA10 (`sin estacionId` -> `VALIDATION_ERROR`) debe regenerarse, porque ahora `{ zonaId }` es una entrada válida (ver US-13 CA9). El resto de tests de US-1, US-3, US-6, US-7 y US-9 siguen siendo válidos; se añaden casos nuevos.

## [US-12] Crear zonas

Épica: CR1 (regla C1)
**Nueva.**
Como GESTOR quiero crear zonas libres o prohibidas para delimitar dónde se pueden dejar los patinetes fuera de estación.

CA1
Escenario: datos semilla de zonas (C1)
  Dado los datos semilla
  Cuando se consultan las zonas
  Entonces existen Z-01 "Explanada del Ágora" de tipo LIBRE, Z-02 "Paseo peatonal del Rectorado" de tipo PROHIBIDA y Z-03 "Aparcamiento ETSID" de tipo LIBRE

CA2
Escenario: el gestor crea una zona (C1)
  Dado u5 (GESTOR)
  Cuando u5 crea una zona con `{ "nombre": "Plaza Norte", "tipo": "LIBRE" }`
  Entonces la respuesta es 201 con una zona `{ id, nombre: "Plaza Norte", tipo: "LIBRE" }`

CA3
Escenario: otro rol no puede crear zonas (C1)
  Dado u1 (USUARIO)
  Cuando u1 crea una zona con `{ "nombre": "Plaza Norte", "tipo": "LIBRE" }`
  Entonces la respuesta es 409 con `{ "code": "ROL_NO_AUTORIZADO" }` y no se crea ninguna zona

CA4
Escenario: tipo de zona inválido (C1)
  Dado u5 (GESTOR)
  Cuando u5 crea una zona con `{ "nombre": "Plaza Norte", "tipo": "OTRA" }`
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` (decisión de equipo: el CR no define código)

## [US-13] Devolver un patinete en zona libre

Épica: CR1 (reglas C2, C3, C6; orden de validación del CR)
**Modifica US-9** (issue #46; spec `devolucion-vehiculo`, requisitos de devolución y "Orden de validación"; añade el requisito de devolución libre).
Como USUARIO quiero devolver mi patinete en una zona autorizada para terminar el préstamo cuando las estaciones están llenas.

CA1
Escenario: devolución libre correcta (C2, ejemplo del CR)
  Dado que u1 tiene P-017 (batería 20 %) EN_CURSO desde las 09:40 y el reloj a las 09:50
  Cuando u1 hace `POST /prestamos/:id/devolver` con `{ "zonaId": "Z-01" }`
  Entonces la respuesta es 200, el Prestamo queda FINALIZADO con minutos 10, P-017 queda FUERA_DE_ESTACION con zonaId "Z-01" y su batería es 17 %

CA2
Escenario: una bici no puede devolverse en zona (C2)
  Dado que u1 tiene B-001 EN_CURSO
  Cuando u1 hace `POST /prestamos/:id/devolver` con `{ "zonaId": "Z-01" }`
  Entonces la respuesta es 409 con `{ "code": "DEVOLUCION_LIBRE_NO_PERMITIDA" }` y el préstamo sigue EN_CURSO

CA3
Escenario: zona prohibida (C3)
  Dado que u1 tiene P-017 EN_CURSO
  Cuando u1 hace `POST /prestamos/:id/devolver` con `{ "zonaId": "Z-02" }`
  Entonces la respuesta es 409 con `{ "code": "ZONA_PROHIBIDA" }`, el préstamo sigue EN_CURSO y P-017 sigue EN_USO

CA4
Escenario: tercera devolución libre en 7 días permitida (C6)
  Dado que u2 ha hecho 2 devoluciones libres en los últimos 7 días y tiene un patinete EN_CURSO
  Cuando u2 devuelve en `{ "zonaId": "Z-03" }`
  Entonces la respuesta es 200

CA5
Escenario: cuarta devolución libre en 7 días bloqueada (C6)
  Dado que u2 ya hizo 3 devoluciones libres en los últimos 7 días y tiene un patinete EN_CURSO
  Cuando u2 devuelve en `{ "zonaId": "Z-03" }`
  Entonces la respuesta es 409 con `{ "code": "DEVOLUCION_LIBRE_BLOQUEADA" }` y el préstamo sigue EN_CURSO

CA6
Escenario: las devoluciones libres de hace más de 7 días no cuentan (C6)
  Dado que u2 hizo 3 devoluciones libres hace más de 7 días y tiene un patinete EN_CURSO
  Cuando u2 devuelve en `{ "zonaId": "Z-03" }`
  Entonces la respuesta es 200

CA7
Escenario: solo el titular devuelve, también en zona (C-orden)
  Dado un préstamo EN_CURSO de u1 con un patinete
  Cuando u2 devuelve con `{ "zonaId": "Z-02" }`
  Entonces el código es `NO_ES_TITULAR` (antes que `ZONA_PROHIBIDA`)

CA8
Escenario: orden de validación en devolución libre (C-orden)
  Dado que u2 tiene ya 3 devoluciones libres en 7 días y una bici EN_CURSO
  Cuando u2 devuelve con `{ "zonaId": "Z-02" }`
  Entonces el código es `DEVOLUCION_LIBRE_NO_PERMITIDA` (antes que `ZONA_PROHIBIDA` y `DEVOLUCION_LIBRE_BLOQUEADA`)

CA9
Escenario: orden entre zona prohibida y bloqueo (C-orden)
  Dado que u2 tiene ya 3 devoluciones libres en 7 días y un patinete EN_CURSO
  Cuando u2 devuelve con `{ "zonaId": "Z-02" }`
  Entonces el código es `ZONA_PROHIBIDA` (antes que `DEVOLUCION_LIBRE_BLOQUEADA`)

CA10
Escenario: la devolución en estación no cambia (C2)
  Dado que u1 tiene P-017 EN_CURSO
  Cuando u1 devuelve con `{ "estacionId": "ST-05" }`
  Entonces la respuesta es 200, P-017 queda DISPONIBLE en "ST-05" y no cuenta como devolución libre

CA11
Escenario: entrada sin estación ni zona (sustituye a US-9 CA10)
  Dado un préstamo EN_CURSO de u1
  Cuando u1 hace `POST /prestamos/:id/devolver` con `{}`
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` (decisión de equipo: el CR no define código)

CA12
Escenario: zona inexistente (decisión de la Puerta 2: el CR no define código)
  Dado un préstamo EN_CURSO de u1 con P-017 y que la zona "Z-99" no existe
  Cuando u1 hace `POST /prestamos/:id/devolver` con `{ "zonaId": "Z-99" }`
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` (no `ZONA_PROHIBIDA`, solo para zonas de tipo PROHIBIDA) y el préstamo sigue EN_CURSO

CA13
Escenario: estación y zona a la vez (decisión de la Puerta 2: el CR no define código)
  Dado un préstamo EN_CURSO de u1 con P-017
  Cuando u1 hace `POST /prestamos/:id/devolver` con `{ "estacionId": "ST-05", "zonaId": "Z-01" }`
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` (exactamente uno de los dos) y el préstamo sigue EN_CURSO

## [US-14] Excluir de disponibilidad y de reserva los patinetes fuera de estación

Épica: CR1 (regla C4)
**Modifica US-1** (docksLibres y disponibles; issue de US-1, no consta en `docs/`; spec `estaciones-disponibilidad`), **US-6** (issue #43; spec `reserva-vehiculo`) y **US-7** (issue #44; spec `desbloqueo-vehiculo`).
Como USUARIO quiero que un patinete dejado fuera de estación no cuente como disponible ni ocupe un dock para no intentar reservarlo ni ver estaciones más llenas de lo real.

CA1
Escenario: no ocupa dock (C4, E1 R2)
  Dado una estación de capacidad 10 con 3 vehículos DISPONIBLE y P-017 FUERA_DE_ESTACION en "Z-01"
  Cuando se consulta `GET /estaciones`
  Entonces la estación tiene 7 docksLibres

CA2
Escenario: no cuenta como disponible (C4, E1 R3)
  Dado P-017 FUERA_DE_ESTACION en "Z-01"
  Cuando se consulta `GET /estaciones`
  Entonces ninguna estación suma P-017 en patinetesDisponibles

CA3
Escenario: no se puede reservar (C4)
  Dado P-017 FUERA_DE_ESTACION
  Cuando u1 hace `POST /vehiculos/P-017/reservar`
  Entonces la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

CA4
Escenario: no se puede desbloquear (C4)
  Dado P-017 FUERA_DE_ESTACION
  Cuando u1 hace `POST /vehiculos/P-017/desbloquear`
  Entonces la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

## [US-15] Ver y filtrar en el catálogo los patinetes fuera de estación

Épica: CR1 (regla C8)
**Modifica US-3** (issue #26; spec `busqueda-vehiculos`).
Como USUARIO quiero ver en el catálogo los patinetes fuera de estación con su zona y filtrar por estado para saber dónde se han quedado.

CA1
Escenario: el catálogo muestra el vehículo con su zona (C8)
  Dado P-017 FUERA_DE_ESTACION en "Z-01"
  Cuando se consulta `GET /vehiculos?tipo=PATINETE`
  Entonces P-017 aparece con estado "FUERA_DE_ESTACION" y zonaId "Z-01"

CA2
Escenario: filtro por estado (C8)
  Dado P-017 FUERA_DE_ESTACION y el resto de la flota semilla
  Cuando se consulta `GET /vehiculos?estado=FUERA_DE_ESTACION`
  Entonces se devuelve solo P-017

CA3
Escenario: solo disponibles lo excluye (C4, C8)
  Dado P-017 FUERA_DE_ESTACION en "Z-01"
  Cuando se consulta `GET /vehiculos?tipo=PATINETE&soloDisponibles=true`
  Entonces P-017 no aparece

CA4
Escenario: estado inválido (decisión de equipo)
  Dado los datos semilla
  Cuando se consulta `GET /vehiculos?estado=OTRO`
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }`

CA5
Escenario: el fuera de estación no es reservable aunque tenga batería (C8)
  Dado P-017 FUERA_DE_ESTACION en "Z-01" con batería 20
  Cuando se consulta `GET /vehiculos?tipo=PATINETE`
  Entonces P-017 aparece con `reservable` false y `marca` null (la marca sigue la regla de US-4: batería 20 no es baja)

## [US-16] Cobrar el recargo de devolución libre

Épica: CR1 (regla C5; afecta a E3 R3-R4)
**Nueva.** E3 no tiene historias ni spec todavía: esta historia se construye sobre la tarifa de E3 R1 y debe coordinarse con las historias de E3.
Como USUARIO quiero conocer el recargo de 1,00 € de la devolución libre para decidir si devuelvo en estación o en zona.

CA1
Escenario: recargo sin bono (C5, ejemplo del CR)
  Dado que u1 devuelve P-017 en "Z-01" tras 10 minutos
  Cuando termina la devolución
  Entonces el Prestamo tiene importeCent 200, recargoCent 100 y total 300

CA2
Escenario: el recargo no se descuenta con el bono (C5, ejemplo del CR)
  Dado que u2 (BONO_PLUS) devuelve un patinete en "Z-03" tras 10 minutos
  Cuando termina la devolución
  Entonces el Prestamo tiene importeCent 100, recargoCent 100 y total 200

CA3
Escenario: el recargo no cuenta para el tope diario (C5, E3 R3)
  Dado que u1 ya pagó 500 céntimos hoy y devuelve un patinete en "Z-01" tras 10 minutos
  Cuando termina la devolución
  Entonces el Prestamo tiene importeCent 100 y recargoCent 100

CA4
Escenario: la devolución en estación no lleva recargo (C5)
  Dado que u1 devuelve P-017 en "ST-05" tras 10 minutos
  Cuando termina la devolución
  Entonces el Prestamo tiene importeCent 200 y recargoCent 0

CA5
Escenario: una devolución rechazada no cobra recargo (C3)
  Dado que u1 intenta devolver P-017 en "Z-02"
  Cuando la API responde `ZONA_PROHIBIDA`
  Entonces el Prestamo sigue EN_CURSO con recargoCent 0

## [US-17] Recoger un vehículo y devolverlo a una estación

Épica: CR1 (regla C7)
**Nueva.**
Como OPERARIO quiero recoger un vehículo fuera de estación y dejarlo en una estación para reintegrarlo a la flota.

CA1
Escenario: recogida correcta (C7, ejemplo del CR)
  Dado P-017 FUERA_DE_ESTACION en "Z-01" con batería 17 % y "ST-02" con dock libre
  Cuando u4 (OPERARIO) hace `POST /vehiculos/P-017/recoger` con `{ "estacionId": "ST-02" }`
  Entonces la respuesta es 200, P-017 queda DISPONIBLE en "ST-02" y sin zonaId, y sigue sin ser reservable por su batería (E2 R5)

CA2
Escenario: solo el operario recoge (C7)
  Dado P-017 FUERA_DE_ESTACION
  Cuando u1 (USUARIO) hace `POST /vehiculos/P-017/recoger` con `{ "estacionId": "ST-02" }`
  Entonces la respuesta es 409 con `{ "code": "ROL_NO_AUTORIZADO" }` y P-017 sigue FUERA_DE_ESTACION

CA3
Escenario: estación llena (C7, E2 R9)
  Dado P-017 FUERA_DE_ESTACION y "ST-07" sin docks libres
  Cuando u4 hace `POST /vehiculos/P-017/recoger` con `{ "estacionId": "ST-07" }`
  Entonces la respuesta es 409 con `{ "code": "ESTACION_LLENA" }` y P-017 sigue FUERA_DE_ESTACION

CA4
Escenario: estación no operativa (C7, E2 R8)
  Dado P-017 FUERA_DE_ESTACION y "ST-09" con activa = false
  Cuando u4 hace `POST /vehiculos/P-017/recoger` con `{ "estacionId": "ST-09" }`
  Entonces la respuesta es 409 con `{ "code": "ESTACION_NO_OPERATIVA" }` y P-017 sigue FUERA_DE_ESTACION

CA5
Escenario: entrada sin estación (decisión de equipo)
  Dado P-017 FUERA_DE_ESTACION
  Cuando u4 hace `POST /vehiculos/P-017/recoger` con `{}`
  Entonces la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }`

## Preguntas abiertas (para la Puerta 1)

1. El CR no fija la ruta para crear/listar zonas (US-12); proponemos `POST /zonas` y `GET /zonas`.
2. El CR no dice si `recoger` aplica a vehículos que no estén `FUERA_DE_ESTACION` (p. ej. AVERIADO de E4); US-17 solo cubre el caso FUERA_DE_ESTACION.
3. Las "3 devoluciones libres en 7 días" se cuentan sobre préstamos FINALIZADOS con zona, en ventana móvil de 7 x 24 h hasta `now`; el CR no precisa más.
4. US-16 depende de que E3 R1 (tarifa) esté implementada; hoy E3 no tiene historias.

## Decisiones de la Puerta 1 (APROBADO por una persona)

1. Rutas `POST /zonas` y `GET /zonas`; el usuario se identifica igual que en reservas y devoluciones (`X-Usuario-Id`).
2. `recoger` solo para FUERA_DE_ESTACION; en otro estado, 409 `VEHICULO_NO_DISPONIBLE` (añadir criterio a US-17).
3. Ventana móvil de 7×24 h hasta `now` sobre préstamos FINALIZADOS con zona.
4. US-16 se publica pero se APLAZA: depende de E3 R1 (no existe). Solo se retoma si E3 R1 está en main antes de las 16:30.
5. El issue de US-1 es el #24.
Orden de trabajo: US-12, US-13, US-14, US-15, US-17.
