# Design

## Context

Quinta historia de E4 sobre la tabla `incidencia` creada en [US-26] (columnas `estado` y `resuelta_en` ya existen; esta historia las modifica por primera vez). Reutiliza `usuario` (cabecera `X-Usuario-Id`, rol en `usuario.rol`), el router `incidenciasRouter(db, now)` y `RolUsuario` de `domain/zonas.ts`. Spec: `specs/reporte-incidencias/spec.md`. Motivación: `proposal.md`.

[US-29] (issue #78, la cola `GET /api/incidencias` y la pantalla "Cola del operario") la hace otra persona en paralelo y no está en `main`. Esta historia no define ni implementa ese listado.

Decisión de la persona en la puerta 2 (opción A): este change cubre **solo la API** (CA1 a CA6, con CA3b y CA6b). El CA7 (UI, botón "Tomar") se aplaza hasta que [US-29] esté en `main` (ver `## CA7 (UI) aplazado hasta US-29`). Este change no toca `apps/web`.

## Goals / Non-Goals

**Goals:** cambio de estado de una incidencia con R8 y R9 en una función pura, vía `PATCH /api/incidencias/:id`.

**Non-Goals:** R11 ([US-31]): al resolver NO se toca el vehículo (sigue `AVERIADO`) ni la batería; solo `incidencia.estado` y `incidencia.resuelta_en`. Cola, filtro y orden (R10, [US-29]). Botón "Tomar" y cualquier cambio en `apps/web` (CA7, aplazado). Botón "Resolver" en la UI (la épica no lo dibuja). Reabrir o cancelar incidencias.

## Decisions

1. **Capacidad**: `modify-spec` sobre `reporte-incidencias` con requisitos `ADDED` (ya contiene el ciclo de vida de la incidencia desde [US-27]; su `Purpose` está sin fijar). No se crea `gestion-incidencias` para no colisionar con el nombre que elija [US-29] al archivarse en paralelo; el delta no repite ningún nombre de requisito existente.
2. **Ruta**: `PATCH /api/incidencias/:id` con cuerpo `{ "estado": "ABIERTA" | "EN_REPARACION" | "RESUELTA" }` y cabecera `X-Usuario-Id`. La épica no la define; `PATCH` porque se modifica un campo de un recurso existente. Convive con el `GET /api/incidencias` de [US-29] en el mismo router sin solaparse (distinto método). `:id` es el id de la incidencia (`INC-01` en la semilla).
3. **Códigos HTTP** (la épica admite 409 o 422): `ROL_NO_AUTORIZADO` → **409** (como `zonas` y `recogida-vehiculo`); `TRANSICION_INVALIDA` → **409** (choca con el estado actual; como `INCIDENCIA_DUPLICADA` y `LIMITE_INCIDENCIAS` en [US-26]). Se devuelven `{ code, message }` con `message` en castellano no vacío.
4. **Orden de evaluación** (solo el orden rol → transición lo comprueba un escenario, CA6b; el resto es decisión de equipo sin CA, igual que en [US-26]): cabecera ausente → 422 `VALIDATION_ERROR`; usuario desconocido → 422 `VALIDATION_ERROR`; rol (409 `ROL_NO_AUTORIZADO`); incidencia inexistente → 404 `{ code: "NOT_FOUND", message }` (como US-6 y US-26); `estado` fuera de `ABIERTA`/`EN_REPARACION`/`RESUELTA` o ausente → 422 `VALIDATION_ERROR` (como [US-29] CA7); transición (409 `TRANSICION_INVALIDA`). Gana el primer fallo y no se escribe nada. El rol va el primero para no revelar a un `USUARIO` si una incidencia existe.
5. **Escritura**: un `UPDATE incidencia SET estado = ?, resuelta_en = ? WHERE id = ?` con `resuelta_en = now().toISOString()` si el destino es `RESUELTA` y NULL si es `EN_REPARACION`. Fechas ISO UTC como el resto de tablas. No se toca `vehiculo`, `reserva` ni `prestamo` (R11 es de [US-31]).
6. **Función pura** `validarCambioEstado` en `domain/incidencias.ts`: devuelve el primer fallo (rol, luego transición) o `null`. El reloj no interviene en la regla; `now` solo se usa en la ruta para `resuelta_en`.
7. **UI aplazada**: el botón "Tomar" (CA7) no forma parte de este change; sus decisiones de diseño (actualización de la fila en cliente, sin botón "Resolver", mensaje de error) están en `## CA7 (UI) aplazado hasta US-29`. La resolución de una incidencia queda solo en API (nota de la Puerta 1 de E4).

## Interfaz y datos de prueba

### Endpoint

`PATCH /api/incidencias/:id`. Cabecera `X-Usuario-Id: <usuarioId>`. Cuerpo `{ "estado": string }`. Se monta en el `incidenciasRouter(db, now)` ya existente (`app.use('/api', incidenciasRouter(db, now))` en `createApp`).

- 200: la Incidencia `{ "id": string, "vehiculoId": string, "usuarioId": string, "tipo": string, "gravedad": "GRAVE" | "LEVE", "descripcion": string, "estado": "EN_REPARACION" | "RESUELTA", "creadaEn": string, "resueltaEn": string | null }` (`resueltaEn` ISO UTC; `null` al pasar a `EN_REPARACION`).
- 409: `{ "code": "ROL_NO_AUTORIZADO" | "TRANSICION_INVALIDA", "message": string }`.
- 404 `NOT_FOUND` y 422 `VALIDATION_ERROR`: decisión 4, sin escenario.

### Funciones puras

`apps/api/src/domain/incidencias.ts` (sin BD; `EstadoIncidencia` ya existe; `RolUsuario` se importa de `domain/zonas.ts`):

```ts
export type CodigoErrorCambioEstado = 'ROL_NO_AUTORIZADO' | 'TRANSICION_INVALIDA';
export function validarCambioEstado(i: {
  rol: RolUsuario;            // 'USUARIO' | 'OPERARIO' | 'GESTOR'
  actual: EstadoIncidencia;
  destino: EstadoIncidencia;
}): CodigoErrorCambioEstado | null; // rol distinto de OPERARIO => 'ROL_NO_AUTORIZADO'; si no, solo ABIERTA->EN_REPARACION y EN_REPARACION->RESUELTA dan null; el resto 'TRANSICION_INVALIDA'
```

Pruebas unitarias (mismos valores que CA3b y CA6b): con `rol: 'OPERARIO'`: `('ABIERTA','EN_REPARACION')` y `('EN_REPARACION','RESUELTA')` → `null`; `('ABIERTA','RESUELTA')`, `('EN_REPARACION','ABIERTA')`, `('RESUELTA','EN_REPARACION')`, `('RESUELTA','ABIERTA')`, `('ABIERTA','ABIERTA')`, `('EN_REPARACION','EN_REPARACION')`, `('RESUELTA','RESUELTA')` → `'TRANSICION_INVALIDA'`; `{ rol: 'USUARIO', actual: 'ABIERTA', destino: 'EN_REPARACION' }` y `{ rol: 'GESTOR', … }` y `{ rol: 'USUARIO', actual: 'ABIERTA', destino: 'RESUELTA' }` → `'ROL_NO_AUTORIZADO'`.

### Datos de partida (API)

Todos los escenarios: `createApp(db, () => new Date('2026-12-01T09:10:00+01:00'))` (`08:10Z`) con `openDb(':memory:')` y `seed(db)`. Usuarios: u1 `USUARIO`, u4 `OPERARIO` (semilla). Tras `seed(db)` la tabla `incidencia` tiene 1 fila: `INC-01` (B-060, u2, `FRENOS`, `GRAVE`, "Freno trasero sin respuesta", `ABIERTA`, `creada_en` `2026-11-29T09:00:00.000Z`, `resuelta_en` NULL). El test lee el resultado con `SELECT estado, resuelta_en FROM incidencia WHERE id = 'INC-01'`.

| Escenario | Usuario | Preparación tras `seed(db)` | Petición | Resultado |
|---|---|---|---|---|
| CA1 | u4 | ninguna | `PATCH /api/incidencias/INC-01` `{ "estado": "EN_REPARACION" }` | 200 con la Incidencia de la spec (`estado` "EN_REPARACION", `resueltaEn` null); fila `EN_REPARACION`, `resuelta_en` NULL |
| CA2 | u4 | `UPDATE incidencia SET estado = 'EN_REPARACION' WHERE id = 'INC-01'` | `PATCH /api/incidencias/INC-01` `{ "estado": "RESUELTA" }` | 200, `estado` "RESUELTA", `resueltaEn` `2026-12-01T08:10:00.000Z`, `creadaEn` `2026-11-29T09:00:00.000Z`; fila con el mismo `resuelta_en` |
| CA3 | u4 | ninguna | `PATCH /api/incidencias/INC-01` `{ "estado": "RESUELTA" }` | 409 `TRANSICION_INVALIDA`; fila `ABIERTA`, `resuelta_en` NULL |
| CA4 | u4 | UPDATE de CA2 | `PATCH /api/incidencias/INC-01` `{ "estado": "ABIERTA" }` | 409 `TRANSICION_INVALIDA`; fila `EN_REPARACION` |
| CA5 | u4 | `UPDATE incidencia SET estado = 'RESUELTA', resuelta_en = '2026-11-30T09:00:00.000Z' WHERE id = 'INC-01'` | `PATCH /api/incidencias/INC-01` `{ "estado": "EN_REPARACION" }` | 409 `TRANSICION_INVALIDA`; fila `RESUELTA`, `resuelta_en` `2026-11-30T09:00:00.000Z` |
| CA6 | u1 | ninguna | `PATCH /api/incidencias/INC-01` `{ "estado": "EN_REPARACION" }` | 409 `ROL_NO_AUTORIZADO`; fila `ABIERTA` |
| CA3b, CA6b | — | — | llamadas a `validarCambioEstado` | valores de la spec |

Todos fallan sin código: sin la ruta el estado HTTP sería 404 sin `code` y la fila no cambiaría.

## CA7 (UI) aplazado hasta US-29

**Decisión (puerta 2, opción A).** CA1 a CA6 (API) se hacen y fusionan ya. El CA7 (botón "Tomar") queda fuera de este change porque depende de la pantalla "Cola del operario" y del `GET /api/incidencias` de [US-29] (issue #78, otra persona, no en `main`): un test de UI del CA7 no puede entrar ahora en `main` (dependería de una pantalla que no existe y rompería el CI). Este change **no cierra el issue #79**: la PR usa `Refs #79` hasta que se haga el CA7. El handler de "Tomar" y su test `apps/web/src/test/e4-us-30.test.tsx` se hacen en un change aparte (p. ej. `us-30-boton-tomar`) cuando [US-29] esté en `main`; lo que sigue se conserva tal cual para recuperarlo sin reescribirlo.

**Supuestos sobre la pantalla de [US-29]** (si [US-29] elige otra forma, se ajustan solo los pasos 2 y 3 del test): (a) la sección tiene nombre accesible "Cola del operario"; (b) cada incidencia es un `li` con su estado como texto y el botón "Tomar" (el CA8 de [US-29] ya exige el botón); (c) el listado es un array de Incidencias.

**Decisiones de diseño del CA7 (para el change posterior)**:

- El botón "Tomar" solo aparece en filas `ABIERTA` y, tras un 200, la fila se actualiza en el cliente con el `estado` de la respuesta (sin volver a pedir el listado), de modo que la fila sigue visible con "EN_REPARACION" aunque el listado de [US-29] se haya pedido con `?estado=ABIERTA`. No hay botón "Resolver" (el wireframe de E4 solo dibuja "Tomar"; la resolución queda solo en API).
- Mensaje de error (sin CA, no verificable por los tests): si el `PATCH` responde con `{ code, message }`, se muestra `<p role="alert">` con `<message> (<code>)` como en [US-11] (`textoError` de `App.tsx`) y la fila no cambia. Si el DEV lo quiere, se añade un CA8 al abrir el change posterior.

**Texto íntegro del CA7** (requisito y escenario, tal como estaban en el delta spec):

> ### Requirement: El botón Tomar pasa la incidencia a EN_REPARACION (UI)
>
> Convenciones: pantalla `<App />` con `fetch` mockeado; la sección "Cola del operario", su listado y la fila de cada incidencia (gravedad, vehículo, tipo, descripción, estado y botón "Tomar") son de [US-29]; este requisito solo fija el comportamiento del botón.
>
> El sistema MUST, al pulsar "Tomar" en la fila de una incidencia `ABIERTA` de "Cola del operario", llamar a `PATCH /api/incidencias/<id>` con la cabecera `X-Usuario-Id` igual al usuario de demo seleccionado y el cuerpo `{ "estado": "EN_REPARACION" }`, y, si la respuesta es 200, mostrar en esa fila el estado "EN_REPARACION" en lugar de "ABIERTA" y dejar de ofrecer el botón "Tomar" en esa fila. Las demás filas no cambian. (Origen: E4 wireframe orientativo, R9, [US-30] CA7)
>
> #### Scenario: [US-30] CA7 el botón "Tomar" pasa la incidencia a EN_REPARACION
>
> - **GIVEN** el selector "Usuario de demo" en u4, la sección "Cola del operario" con las filas de B-060 (`INC-01`, `GRAVE`, `ABIERTA`) y B-004 (`INC-T1`, `LEVE`, `ABIERTA`), cada una con su botón "Tomar", y `PATCH /api/incidencias/INC-01` mockeado con 200 y la Incidencia `INC-01` con `estado` "EN_REPARACION"
> - **WHEN** u4 pulsa "Tomar" en la fila de B-060
> - **THEN** `fetch` recibe `PATCH /api/incidencias/INC-01` con la cabecera `X-Usuario-Id: u4` y el cuerpo `{"estado":"EN_REPARACION"}`; la fila de B-060 muestra el texto "EN_REPARACION", no muestra "ABIERTA" y no contiene el botón "Tomar"; y la fila de B-004 sigue mostrando "ABIERTA" y su botón "Tomar", y no se hizo ningún `PATCH` sobre `INC-T1`

**Test de UI del CA7** (`apps/web/src/test/e4-us-30.test.tsx`, a escribir en el change posterior), monta `<App />` (`apps/web/src/App.tsx`) con `fetch` mockeado como en `e2-us-11.test.tsx` (`vi.spyOn(globalThis, 'fetch')`). Para no depender del código de [US-29], el mock responde a `GET /api/incidencias` (con cualquier query string) con el array de Incidencias siguiente, que usa la forma del diccionario `Incidencia` de E4:

```json
[
  { "id": "INC-01", "vehiculoId": "B-060", "usuarioId": "u2", "tipo": "FRENOS", "gravedad": "GRAVE", "descripcion": "Freno trasero sin respuesta", "estado": "ABIERTA", "creadaEn": "2026-11-29T09:00:00.000Z", "resueltaEn": null },
  { "id": "INC-T1", "vehiculoId": "B-004", "usuarioId": "u1", "tipo": "LUCES", "gravedad": "LEVE", "descripcion": "Luz trasera no enciende", "estado": "ABIERTA", "creadaEn": "2026-11-30T09:00:00.000Z", "resueltaEn": null }
]
```

Mocks del resto de la pantalla (las peticiones que ya hace `App` al montar): `GET /api/estaciones` → `[]`, `GET /api/vehiculos` (con o sin query) → `[]`, `GET /api/prestamos/en-curso` → `{ "prestamo": null }`. Mock del cambio: `PATCH /api/incidencias/INC-01` → 200 con `{ …INC-01 anterior, "estado": "EN_REPARACION" }`. Cualquier otra petición lanza `Petición no prevista` (como en `e2-us-11`).

Pasos y elementos que comprueba el test:

1. Seleccionar "Usuario de demo" (`<select>` con ese label) = `u4`.
2. Esperar la sección con nombre accesible "Cola del operario" (`getByRole('region', { name: 'Cola del operario' })`); sus filas son `<li>`. Fila de B-060 = el `li` que contiene el texto "B-060" dentro de esa sección; fila de B-004 igual. Cada fila contiene el texto de su estado ("ABIERTA") y un botón con nombre accesible exacto "Tomar".
3. Pulsar "Tomar" en la fila de B-060.
4. Comprobar la llamada: método `PATCH`, URL `/api/incidencias/INC-01`, cabeceras `X-Usuario-Id: u4` y `Content-Type: application/json`, cuerpo `JSON.stringify({ estado: 'EN_REPARACION' })`.
5. Esperar que la fila de B-060 contenga "EN_REPARACION", no contenga "ABIERTA" y no contenga el botón "Tomar"; la fila de B-004 sigue con "ABIERTA" y su botón "Tomar"; ninguna llamada `PATCH` a `/api/incidencias/INC-T1`.

Implementación UI esperada (para `implement-web`): handler en la fila de [US-29] que hace `fetch('/api/incidencias/<id>', { method: 'PATCH', headers: { 'X-Usuario-Id': usuario, 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: 'EN_REPARACION' }) })` y, si `r.ok`, sustituye la incidencia de ese id por el JSON de la respuesta en el estado local (decisión 7). En error, decisión 8.

Implementación UI esperada del change posterior: ver el párrafo anterior. El handler de "Tomar" y su test `apps/web/src/test/e4-us-30.test.tsx` NO se hacen en este change.

## Tests afectados

Ninguno de los de API (`e4-us-26`, `e4-us-27`, `e4-us-28`, `app.test.ts`) cambia por esta historia: el `PATCH` es una ruta nueva en el router existente. Esta historia ya no toca `apps/web`: no cambia ni se añade ningún test web (`App.test.tsx`, `e1-us-5`, `e2-us-11` intactos; `e4-us-30.test.tsx` no existe todavía). Tests nuevos de este change: API del `PATCH` (CA1 a CA6) y unitarios de `validarCambioEstado` (CA3b, CA6b).
