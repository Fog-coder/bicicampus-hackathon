## ADDED Requirements

### Requirement: Consultar el préstamo en curso del usuario

Convenciones: las de la capacidad (reloj `now` inyectado, `Europe/Madrid`, usuario por cabecera `X-Usuario-Id`, estado de `seed(db)` de E1 más las filas `prestamo` que diga cada escenario; las filas se insertan con `estacion_destino_id`, `fin` y `minutos` a `NULL` y `excedido = 0` salvo que se diga otra cosa). Origen: épica E2 (`## Wireframe orientativo`, bloque "Tu préstamo"), historia [US-11] (issue #48), decisión del DEV de añadir este endpoint para que la pantalla recupere el préstamo al abrirse.

El sistema MUST, ante `GET /api/prestamos/en-curso` con la cabecera `X-Usuario-Id` de un usuario existente, responder 200 con un cuerpo `{ "prestamo": <Prestamo> }` si ese usuario tiene un préstamo con `estado = EN_CURSO`, y `{ "prestamo": null }` si no lo tiene. El Prestamo tiene la misma forma que en la devolución: `{ id, codigo, vehiculoId, usuarioId, estacionOrigenId, estacionDestinoId, inicio, fin, minutos, estado, excedido }`, con `estacionDestinoId`, `fin` y `minutos` a `null` mientras está en curso. El sistema MUST NOT devolver préstamos con `estado = FINALIZADO` ni los de otros usuarios. El endpoint solo lee: no modifica ninguna fila. Una cabecera `X-Usuario-Id` ausente o de un usuario que no existe MUST responder 422 con `{ "code": "VALIDATION_ERROR", "message" }` (`message` no vacío), igual que `POST /api/vehiculos/:id/desbloquear`.

#### Scenario: [US-11] CA5a hay un préstamo en curso

- **GIVEN** la fila `prestamo` `id = 'PRE-T1'`, `codigo = 'BC-7K3Q'`, `vehiculo_id = 'B-001'`, `usuario_id = 'u1'`, `estacion_origen_id = 'ST-01'`, `inicio = '2026-12-01T08:10:00.000Z'`, `estado = 'EN_CURSO'` (el test la inserta tras `seed(db)` y pone B-001 en `EN_USO` con `estacion_id = NULL`)
- **WHEN** u1 hace `GET /api/prestamos/en-curso`
- **THEN** la respuesta es 200 con `prestamo` igual a `{ "id": "PRE-T1", "codigo": "BC-7K3Q", "vehiculoId": "B-001", "usuarioId": "u1", "estacionOrigenId": "ST-01", "estacionDestinoId": null, "inicio": "2026-12-01T08:10:00.000Z", "fin": null, "minutos": null, "estado": "EN_CURSO", "excedido": false }`; y, como control, con la misma fila u2 hace `GET /api/prestamos/en-curso` y responde 200 con `{ "prestamo": null }`

#### Scenario: [US-11] CA5b no hay préstamo en curso

- **GIVEN** el estado de `seed(db)` sin ninguna fila `prestamo` (u1 sin préstamos)
- **WHEN** u1 hace `GET /api/prestamos/en-curso`
- **THEN** la respuesta es 200 con el cuerpo exacto `{ "prestamo": null }`; y, como control, tras insertar la fila PRE-T1 de CA5a para u1, la misma petición responde 200 con `prestamo.id = "PRE-T1"`

#### Scenario: [US-11] CA5c no devuelve préstamos finalizados

- **GIVEN** la fila `PRE-T0` de u1 con `codigo = 'BC-T000'`, `vehiculo_id = 'B-002'`, `estacion_origen_id = 'ST-01'`, `estacion_destino_id = 'ST-05'`, `inicio = '2026-12-01T06:00:00.000Z'`, `fin = '2026-12-01T06:30:00.000Z'`, `minutos = 30`, `estado = 'FINALIZADO'`, y la fila PRE-T1 de CA5a (EN_CURSO, u1)
- **WHEN** u1 hace `GET /api/prestamos/en-curso`
- **THEN** la respuesta es 200 con `prestamo.id = "PRE-T1"` y `prestamo.estado = "EN_CURSO"`; y, tras hacer `UPDATE prestamo SET estado = 'FINALIZADO', fin = '2026-12-01T08:50:00.000Z', minutos = 40 WHERE id = 'PRE-T1'`, la misma petición responde 200 con `{ "prestamo": null }`

#### Scenario: [US-11] CA5d cabecera ausente o usuario desconocido

- **GIVEN** la fila PRE-T1 de CA5a (EN_CURSO, u1)
- **WHEN** se hace `GET /api/prestamos/en-curso` sin cabecera `X-Usuario-Id`, y después con `X-Usuario-Id: u99`
- **THEN** ambas respuestas son 422 con `{ "code": "VALIDATION_ERROR" }` y `message` no vacío; y, como control, con `X-Usuario-Id: u1` responde 200 con `prestamo.id = "PRE-T1"`
