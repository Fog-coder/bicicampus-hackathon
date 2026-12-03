# Design

## Context

Historia de UI [US-11] (épica E2, issue #48). Amplía la pantalla `<App />` de [US-5] (`apps/web/src/App.tsx`) con la ficha de vehículo, las acciones y el bloque "Tu préstamo". El change cubre API y UI. Consume `reserva-vehiculo`, `desbloqueo-vehiculo`, `devolucion-vehiculo`, `estaciones-disponibilidad` y `busqueda-vehiculos`, y añade un endpoint (excepción consciente a «no hay endpoints nuevos» de la historia, decidida por el DEV): `GET /api/prestamos/en-curso`. Specs: `specs/pantalla-acciones-vehiculo/spec.md` y `specs/devolucion-vehiculo/spec.md` (delta ADDED).

## Decisions

- La ficha del vehículo se abre con un botón "Ficha" en cada fila de "Lista de vehículos" y usa los datos de la fila (sin petición).
- El préstamo en curso vive en estado local de `App`. Se carga con `GET /api/prestamos/en-curso` al montar y al cambiar el usuario de demo (así sobrevive a recargas), y se crea con la respuesta del desbloqueo (sin volver a pedirlo).
- `GET /api/prestamos/en-curso` (API, `prestamosRouter`): cabecera `X-Usuario-Id`; 200 `{ "prestamo": Prestamo | null }` (solo `EN_CURSO` del usuario); 422 `VALIDATION_ERROR` si falta la cabecera o el usuario no existe (como `desbloquear`). Solo lee.
- Tras una acción con éxito no se vuelven a pedir las listas (se quedan como se cargaron). Tras reservar con 201 la ficha muestra "RESERVADO" (sin petición); tras desbloquear con 201 se cierra la ficha y aparece el bloque.
- El código `{ code, message }` de la API se muestra en un `<p role="alert">`; solo `BATERIA_INSUFICIENTE` tiene texto propio.
- Un fallo de red o una respuesta sin `code` en una acción se captura sin romper la pantalla y sin mensaje (sin CA).

## Interfaz y datos de prueba

### Componente y ruta de vista

`<App />` (`apps/web/src/App.tsx`), sin router. Los tests hacen `render(<App />)` en `apps/web/src/test/` con `fetch` global mockeado (`vi.stubGlobal('fetch', ...)`) y usan `@testing-library/react` + `user-event` o `fireEvent`. Se pueden extraer componentes (`FichaVehiculo`, `PrestamoEnCurso`) dentro de `apps/web/src/`, pero los tests solo usan `<App />`.

### Elementos visibles y accesibles

| Elemento | Marcado | Cómo lo localiza el test |
|---|---|---|
| Usuario de demo | `<label>Usuario de demo <select>` con 5 opciones `value` = `u1`..`u5` y texto "Laia Ferrer (u1)", "Marc Soler (u2)", "Nerea Climent (u3)", "Pau Gisbert (u4)", "Joan Martí (u5)"; seleccionada por defecto `u1` (sin opción vacía) | `getByLabelText('Usuario de demo')` (ya lo comprueba `App.test.tsx`) |
| Botón de ficha | en cada `<li>` de "Lista de vehículos" un `<button>Ficha</button>` (nombre accesible "Ficha") | `within(fila).getByRole('button', {name:'Ficha'})`; fila por `within(lista).getByText(id)` -> `closest('li')` |
| Ficha de vehículo | `<section aria-label="Ficha de vehículo">` solo tras pulsar "Ficha"; contiene `<h2>{id} · {Tipo} · {estación} · batería {n} %</h2>`, `<span>{estado}</span>` (texto exacto del estado, p. ej. "DISPONIBLE"), `<button>Reservar 10 min</button>` y `<button>Desbloquear</button>` | `getByRole('region', {name:'Ficha de vehículo'})`; antes de pulsar `queryByRole(...)` es `null`; textos con `within(ficha)` |
| Título de la ficha | `{Tipo}` = "Patinete" (tipo `PATINETE`) o "Bici" (tipo `BICI`); `{estación}` = nombre de la estación de `estacionId` según `GET /api/estaciones` (si no está, el id); el trozo "· batería {n} %" solo si `bateria` no es `null` (p. ej. "B-001 · Bici · Ágora") | `within(ficha).getByRole('heading', {name: 'P-004 · Patinete · Ágora · batería 88 %'})` o `toHaveTextContent` por trozos |
| Aviso de la ficha | `<p role="alert">` dentro de la ficha, solo tras una acción rechazada; se borra al pulsar otra acción | `within(ficha).getByRole('alert')`; antes `queryByRole('alert')` es `null` |
| Bloque del préstamo | `<section aria-label="Tu préstamo">` solo con préstamo EN_CURSO; contiene `<h2>Tu préstamo {codigo}</h2>`, `<p>{vehiculoId} · desde {estación origen}</p>` (nombre de `estacionOrigenId` según `GET /api/estaciones`, si no está el id), el selector y el botón | `getByRole('region', {name:'Tu préstamo'})`; ausente: `queryByRole('region', {name:'Tu préstamo'})` es `null`; `within(bloque).getByRole('heading', {name:'Tu préstamo BC-7K3Q'})`; `within(bloque).getByText('B-001 · desde Ágora')` |
| Cronómetro (CA5) | `<span data-testid="cronometro">HH:MM:SS</span>` dentro del bloque: `Date.now() - Date.parse(inicio)` en segundos enteros hacia abajo, 2 dígitos por campo (horas pueden pasar de 99 sin truncar), mínimo `00:00:00`; se actualiza cada segundo con `setInterval` (se limpia al desmontar) | `within(bloque).getByTestId('cronometro')` con `toHaveTextContent('00:23:41')` |
| Selector de devolución | `<label>Devolver en <select>` dentro del bloque, una `<option value={id}>{nombre}</option>` por estación de `GET /api/estaciones` en el orden de la API, sin opción vacía, seleccionada la primera | `within(bloque).getByLabelText('Devolver en')`; opciones con `within(select).getAllByRole('option')`; elegir con `selectOptions(select, 'ETSA')` |
| Botón devolver | `<button>Devolver</button>` dentro del bloque (nombre exacto "Devolver") | `within(bloque).getByRole('button', {name:'Devolver'})` |
| Aviso del bloque | `<p role="alert">` dentro del bloque, solo tras una devolución rechazada | `within(bloque).getByRole('alert')` |

Los ids B-001, P-004… aparecen en la "Lista de vehículos", en la ficha y en el bloque: los tests siempre acotan con `within(...)`.

### Errores de negocio

Se muestran en `<p role="alert">` (en la ficha o en el bloque). Texto: `BATERIA_INSUFICIENTE` -> "Este patinete no tiene batería suficiente (BATERIA_INSUFICIENTE)" (CA4); resto de códigos (`ESTACION_LLENA` en CA8, y los demás de E2: `FUERA_DE_SERVICIO`, `VEHICULO_NO_DISPONIBLE`, `USUARIO_BLOQUEADO`, `PRESTAMO_ACTIVO`, `RESERVA_CADUCADA`, `NO_ES_TITULAR`, `ESTACION_NO_OPERATIVA`) -> `{message} ({code})` si el cuerpo trae `message` no vacío y `{code}` solo si no. Solo CA4 y CA8 tienen escenario; los demás siguen la misma regla sin CA propio. Los mocks de CA4 y CA8 devuelven solo `{ "code": ... }` (sin `message`).

Formato: no hay importes en esta pantalla.

### Peticiones `fetch`

Todas con `fetch(url)` o `fetch(url, init)`; en los `POST`, `init = { method: 'POST', headers: { 'X-Usuario-Id': '<usuario>', ... } }` con las cabeceras como objeto plano (así `fetchMock.mock.calls[i][1].headers['X-Usuario-Id']` las lee).

| Cuándo | Petición | Respuesta |
|---|---|---|
| Al montar (ya existe, US-5) | `GET /api/estaciones` y `GET /api/vehiculos` | 200, arrays |
| Al montar y al cambiar "Usuario de demo" | `GET /api/prestamos/en-curso`, cabecera `X-Usuario-Id` (usuario seleccionado), sin cuerpo | 200 `{ "prestamo": Prestamo }` o `{ "prestamo": null }` |
| "Reservar 10 min" | `POST /api/vehiculos/<id>/reservar`, cabecera `X-Usuario-Id`, sin cuerpo | 201 Reserva |
| "Desbloquear" | `POST /api/vehiculos/<id>/desbloquear`, cabecera `X-Usuario-Id`, sin cuerpo | 201 Prestamo |
| "Devolver" | `POST /api/prestamos/<prestamo.id>/devolver`, cabeceras `X-Usuario-Id` y `Content-Type: application/json`, cuerpo `JSON.stringify({ estacionId })` | 200 Prestamo FINALIZADO |

"Ficha" no hace petición. Errores: `{ ok: false, status: 409, json: async () => ({ code: '...' }) }`.

### Mock de `fetch` (datos de partida)

El test instala un mock que responde `{ ok: true, status: 200, json: async () => cuerpo }` para `GET`, y `{ ok: true, status: 201, ... }` para los `POST` de reservar y desbloquear, según método y URL exacta. Un mock que reciba una URL o un método no previstos debe lanzar error.

- `GET /api/prestamos/en-curso`: por defecto (todos los escenarios salvo CA5) responde 200 `{ "prestamo": null }`. En CA5 responde según la cabecera `X-Usuario-Id` (en `fetchMock.mock.calls[i][1].headers`): `u1` -> 200 `{ "prestamo": <Prestamo PRE-T1 de abajo> }`; `u2` -> 200 `{ "prestamo": null }`. Para CA5 el test fija `Date` con `vi.useFakeTimers({ toFake: ['Date'] })` y `vi.setSystemTime(new Date('2026-12-01T08:33:41.000Z'))` (solo `Date`, para que `findBy*`/`waitFor` sigan funcionando) y lo restaura con `vi.useRealTimers()`.

- `GET /api/estaciones`: las 8 estaciones de la semilla del design de US-5 (orden: Acceso Camino de Vera `ST-08`, Ágora `ST-01`, Área Deportiva `ST-06`, Biblioteca General `ST-02`, CPI `ST-07`, ETSA `ST-05`, ETSID `ST-04`, ETSINF `ST-03`); no incluye `ST-09`.
- `GET /api/vehiculos` (sin parámetros): los 80 vehículos de la semilla en el formato del design de US-5. Los usados aquí: B-001 (`BICI`, `ST-01`, `DISPONIBLE`, `bateria` null), P-002 (`PATINETE`, `ST-01`, `DISPONIBLE`, 96), P-004 (`PATINETE`, `ST-01`, `DISPONIBLE`, 88; semilla `100 − 4·3`) y P-018 (`PATINETE`, `ST-07`, `DISPONIBLE`, 19). Ejemplo:

```json
{ "id": "P-004", "tipo": "PATINETE", "estacionId": "ST-01", "estado": "DISPONIBLE", "bateria": 88, "reservable": true, "marca": null }
```

- Reserva (CA2), 201 en `POST /api/vehiculos/P-002/reservar`:

```json
{ "id": "RES-T1", "vehiculoId": "P-002", "usuarioId": "u1", "creadaEn": "2026-12-01T08:10:00.000Z", "expiraEn": "2026-12-01T08:20:00.000Z", "estado": "ACTIVA" }
```

- Prestamo (CA3, y base de CA6, CA7 y CA8), 201 en `POST /api/vehiculos/B-001/desbloquear`; es también el `prestamo` de `GET /api/prestamos/en-curso` para `u1` en CA5 (`inicio` + 23 min 41 s = `2026-12-01T08:33:41.000Z`):

```json
{ "id": "PRE-T1", "codigo": "BC-7K3Q", "vehiculoId": "B-001", "usuarioId": "u1", "estacionOrigenId": "ST-01", "estacionDestinoId": null, "inicio": "2026-12-01T08:10:00.000Z", "fin": null, "minutos": null, "estado": "EN_CURSO", "excedido": false }
```

- Devolución (CA7), 200 en `POST /api/prestamos/PRE-T1/devolver` (el test comprueba el cuerpo enviado `{"estacionId":"ST-05"}`):

```json
{ "id": "PRE-T1", "codigo": "BC-7K3Q", "vehiculoId": "B-001", "usuarioId": "u1", "estacionOrigenId": "ST-01", "estacionDestinoId": "ST-05", "inicio": "2026-12-01T08:10:00.000Z", "fin": "2026-12-01T08:50:00.000Z", "minutos": 40, "estado": "FINALIZADO", "excedido": false }
```

- Errores: CA4 -> `POST /api/vehiculos/P-018/desbloquear` responde 409 `{ "code": "BATERIA_INSUFICIENTE" }`; CA8 -> `POST /api/prestamos/PRE-T1/devolver` responde 409 `{ "code": "ESTACION_LLENA" }`.

Trazabilidad de los datos con las specs de API: reserva 201 de P-002 ([US-6] CA1); desbloqueo 201 de B-001 en `ST-01` ([US-7] CA1); `BATERIA_INSUFICIENTE` 409 ([US-6] CA10, [US-7] CA10); devolución en `ST-05` con `minutos = 40` ([US-9] CA1); `ESTACION_LLENA` 409 ([US-9] CA6).

### Interacciones por escenario

| Escenario | Acciones |
|---|---|
| CA1 | `render(<App />)`; esperar a la fila P-004 en "Lista de vehículos"; comprobar que no hay región "Ficha de vehículo"; `click` "Ficha" de la fila P-004 |
| CA2 | `click` "Ficha" de P-002; `click` "Reservar 10 min" dentro de la ficha |
| CA3 | `click` "Ficha" de B-001; comprobar que no hay región "Tu préstamo"; `click` "Desbloquear" |
| CA4 | `click` "Ficha" de P-018; comprobar que no hay `alert` en la ficha; `click` "Desbloquear" |
| CA5 | `Date` fijado; `render(<App />)`; esperar `findByRole('region', {name:'Tu préstamo'})`; comprobar título, "B-001 · desde Ágora", cronómetro "00:23:41", selector y botón; comprobar la llamada `GET /api/prestamos/en-curso` con `X-Usuario-Id: u1`; `selectOptions('Usuario de demo', 'u2')`; esperar a que la región desaparezca (`waitFor`/`waitForElementToBeRemoved`) y comprobar la llamada con `X-Usuario-Id: u2` |
| CA6 | como CA3 hasta que aparece "Tu préstamo"; leer las opciones de "Devolver en" |
| CA7 | como CA3; `selectOptions('Devolver en', 'ETSA')`; `click` "Devolver" |
| CA8 | como CA3; `click` "Devolver" sin cambiar el selector |

Los escenarios sin `Date` fijado (CA1-CA4, CA6-CA8) no comprueban el cronómetro.

### Endpoint de API `GET /api/prestamos/en-curso` (escenarios CA5a-CA5d de `devolucion-vehiculo`)

Cabecera `X-Usuario-Id: <usuarioId>`, sin cuerpo. Respuestas:

- 200 con préstamo: `{ "prestamo": { "id": string, "codigo": string, "vehiculoId": string, "usuarioId": string, "estacionOrigenId": string, "estacionDestinoId": null, "inicio": string, "fin": null, "minutos": null, "estado": "EN_CURSO", "excedido": boolean } }`.
- 200 sin préstamo: `{ "prestamo": null }`.
- 422: `{ "code": "VALIDATION_ERROR", "message": string }` (cabecera ausente o usuario inexistente).

Datos de partida (el test inserta tras `seed(db)`, B-001 pasa a `EN_USO` con `estacion_id = NULL`): fila `prestamo` PRE-T1 (`codigo` `BC-7K3Q`, `vehiculo_id` `B-001`, `usuario_id` `u1`, `estacion_origen_id` `ST-01`, `inicio` `2026-12-01T08:10:00.000Z`, `estado` `EN_CURSO`, `excedido` 0, resto `NULL`); y para CA5c la fila PRE-T0 (`codigo` `BC-T000`, `vehiculo_id` `B-002`, `usuario_id` `u1`, `estacion_origen_id` `ST-01`, `estacion_destino_id` `ST-05`, `inicio` `2026-12-01T06:00:00.000Z`, `fin` `2026-12-01T06:30:00.000Z`, `minutos` 30, `estado` `FINALIZADO`). El reloj no interviene.

| Escenario | Cabecera | Filas | Respuesta |
|---|---|---|---|
| CA5a | u1 y (control) u2 | PRE-T1 | 200 con el Prestamo de PRE-T1; 200 `{ "prestamo": null }` |
| CA5b | u1 | ninguna; después PRE-T1 | 200 `{ "prestamo": null }`; 200 `prestamo.id = "PRE-T1"` |
| CA5c | u1 | PRE-T0 FINALIZADO + PRE-T1 EN_CURSO; después PRE-T1 pasa a FINALIZADO | 200 `prestamo.id = "PRE-T1"`; 200 `{ "prestamo": null }` |
| CA5d | ausente, `u99`; control u1 | PRE-T1 | 422 `VALIDATION_ERROR` (x2); 200 `prestamo.id = "PRE-T1"` |

Se añade al `prestamosRouter` existente (`GET /prestamos/en-curso`; no choca con `POST /prestamos/:id/devolver`).
