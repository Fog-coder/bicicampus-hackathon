# Design

## Context

Historia [US-29] (issue #78, épica E4, R8 y R10). Cubre API y UI. Añade `GET /api/incidencias` a la capacidad `reporte-incidencias` ([US-26] y [US-27]) y una sección nueva de la pantalla `<App />` (capacidad nueva `pantalla-cola-incidencias`). Specs: `specs/reporte-incidencias/spec.md` (delta ADDED) y `specs/pantalla-cola-incidencias/spec.md`. Motivación: `proposal.md`. No hay cambios en `schema.sql` ni en `seed.ts`.

## Decisions

1. **Código HTTP de `ROL_NO_AUTORIZADO`: 409**, igual que `recogida-vehiculo` y `zonas` (la épica admite 409 o 422). El DEV lo ratifica al aprobar.
2. **Orden de comprobaciones** de `GET /api/incidencias`: cabecera `X-Usuario-Id` ausente o usuario inexistente -> 422 `VALIDATION_ERROR` (como el resto de rutas); rol distinto de `OPERARIO` -> 409 `ROL_NO_AUTORIZADO`; `estado` fuera de `ABIERTA`/`EN_REPARACION`/`RESUELTA` -> 422 `VALIDATION_ERROR`. El rol se comprueba antes que el estado (sin CA que lo distinga).
3. **Orden** en función pura `ordenarCola` (sin BD, sin reloj): `GRAVE` antes que `LEVE`; a igual gravedad, `creadaEn` ascendente. El empate total (misma gravedad y mismo instante) queda fuera de alcance (sin CA).
4. **UI: sección solo con `u4`.** El selector de demo no conoce roles, así que `USUARIOS` en `App.tsx` gana un campo `rol` (`u4` = `OPERARIO`) y la sección y su `fetch` solo existen cuando el usuario de demo tiene rol `OPERARIO`. Así los tests web existentes (`e1-us-5`, `e2-us-11`, `App.test.tsx`), cuyo mock lanza error ante URLs imprevistas y que usan `u1`/`u2`, no se rompen.
5. **Botón "Tomar"**: se muestra en cada fila pero sin acción en esta historia (el cambio a `EN_REPARACION` es [US-30]); no hace ninguna petición.
6. La UI siempre pide `estado=ABIERTA` (la cola del wireframe) y no reordena: muestra las filas en el orden de la API.

## Interfaz y datos de prueba

### Endpoint

`GET /api/incidencias?estado=<ABIERTA|EN_REPARACION|RESUELTA>`, cabecera `X-Usuario-Id`, sin cuerpo. Respuestas:

- 200: array de `{ id: string, vehiculoId: string, usuarioId: string, tipo: 'FRENOS'|'PINCHAZO'|'BATERIA'|'LUCES'|'CADENA'|'OTRO', gravedad: 'GRAVE'|'LEVE', descripcion: string, estado: 'ABIERTA'|'EN_REPARACION'|'RESUELTA', creadaEn: string (ISO UTC), resueltaEn: string | null }`, ordenado como R10.
- 409: `{ "code": "ROL_NO_AUTORIZADO", "message": string }` (`USUARIO`, `GESTOR`).
- 422: `{ "code": "VALIDATION_ERROR", "message": string }` (estado inválido; cabecera ausente o usuario inexistente).

`GET /api/incidencias` sin `estado` por un `OPERARIO`: sin CA, fuera de alcance (los CA5 y CA6 solo comprueban el 409 de los no operarios).

### Función pura

`apps/api/src/domain/incidencias.ts`:

```ts
export function ordenarCola<T extends { gravedad: GravedadIncidencia; creadaEn: Date }>(incidencias: T[]): T[];
// GRAVE antes que LEVE; a igual gravedad, creadaEn ascendente. No muta la entrada.
```

Prueba unitaria (mismos valores que CA3 y CA4): con `[LEVE 30-nov, GRAVE 29-nov, GRAVE 1-dic]` devuelve `[GRAVE 29-nov, GRAVE 1-dic, LEVE 30-nov]`; con `[LEVE 29-nov, GRAVE 1-dic]` devuelve `[GRAVE 1-dic, LEVE 29-nov]`.

### Datos de partida (API)

Todos los escenarios: `openDb(':memory:')`, `seed(db)`, `createApp(db, () => ahora)` con `ahora = new Date('2026-12-01T09:10:00+01:00')` (no interviene). Tras `seed(db)`: `incidencia` tiene solo `INC-01` (`B-060`, `u2`, `FRENOS`, `GRAVE`, "Freno trasero sin respuesta", `ABIERTA`, `creada_en` `2026-11-29T09:00:00.000Z`, `resuelta_en` NULL); u1 `USUARIO`, u4 `OPERARIO`, u5 `GESTOR`. Las filas extra las inserta el test a mano con `INSERT INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en)` (no cambian el estado de ningún vehículo):

| id | vehiculo_id | usuario_id | tipo | gravedad | descripcion | estado | creada_en | resuelta_en |
|---|---|---|---|---|---|---|---|---|
| `INC-T1` | B-004 | u1 | `LUCES` | `LEVE` | Luz trasera no enciende | `ABIERTA` | `2026-11-30T10:00:00.000Z` | NULL |
| `INC-T2` | B-003 | u1 | `PINCHAZO` | `GRAVE` | Rueda delantera pinchada | `ABIERTA` | `2026-12-01T08:10:00.000Z` (09:10 Madrid) | NULL |
| `INC-T3` | B-005 | u1 | `LUCES` | `LEVE` | Luz trasera floja | `ABIERTA` | `2026-11-29T08:00:00.000Z` (09:00 Madrid, 1 h antes que `INC-01`) | NULL |
| `INC-T4` | B-004 | u1 | `LUCES` | `LEVE` | Luz trasera no enciende | `EN_REPARACION` | `2026-11-30T10:00:00.000Z` | NULL |

| Escenario | Filas extra | Petición | Resultado |
|---|---|---|---|
| CA1 | ninguna | u4 `GET /api/incidencias?estado=ABIERTA` | 200, array de 1 con los valores de `INC-01` |
| CA2 | `INC-T4` | u4 `?estado=EN_REPARACION`; control u4 `?estado=ABIERTA` | 200 solo `INC-T4`; 200 solo `INC-01` |
| CA3 | `INC-T1`, `INC-T2` | u4 `?estado=ABIERTA` | 200, `vehiculoId` en orden `B-060`, `B-003`, `B-004` |
| CA4 | `INC-T2`, `INC-T3` | u4 `?estado=ABIERTA` | 200, `vehiculoId` en orden `B-060`, `B-003`, `B-005` |
| CA5 | ninguna | u1 `GET /api/incidencias`; control u4 `?estado=ABIERTA` | 409 `ROL_NO_AUTORIZADO`; 200 |
| CA6 | ninguna | u5 `GET /api/incidencias` | 409 `ROL_NO_AUTORIZADO` |
| CA7 | ninguna | u4 `?estado=CERRADA`; control u4 `?estado=ABIERTA` | 422 `VALIDATION_ERROR`; 200 |

### UI: componente y ruta de vista

`<App />` (`apps/web/src/App.tsx`), sin router. El test hace `render(<App />)` en `apps/web/src/test/e4-us-29.test.tsx` con `fetch` global mockeado (`vi.stubGlobal('fetch', ...)`) y `@testing-library/react` + `user-event`. Se puede extraer un componente `ColaOperario` dentro de `apps/web/src/`, pero el test solo usa `<App />`.

### UI: elementos visibles y accesibles

| Elemento | Marcado | Cómo lo localiza el test |
|---|---|---|
| Usuario de demo (ya existe) | `<label>Usuario de demo <select>` con opciones "Laia Ferrer (u1)" ... "Pau Gisbert (u4)", "Joan Martí (u5)"; por defecto `u1` | `selectOptions(getByLabelText('Usuario de demo'), 'u4')` |
| Sección | `<section aria-label="Cola del operario">` con `<h2>Cola del operario</h2>`, solo con el usuario de demo `u4` | `getByRole('region', {name:'Cola del operario'})`; con `u1`: `queryByRole('region', {name:'Cola del operario'})` es `null` |
| Lista | `<ul aria-label="Cola de incidencias">` dentro de la sección, un `<li>` por incidencia en el orden de la API | `within(seccion).getByRole('list', {name:'Cola de incidencias'})` y `getAllByRole('listitem')` (2 filas en CA8) |
| Fila | en el `<li>`, por separado: gravedad (`GRAVE` o `LEVE`), `vehiculoId`, tipo, descripcion entre comillas dobles rectas (`"..."`), estado (`ABIERTA`) y `<button>Tomar</button>` | `within(fila).getByText('GRAVE')`, `getByText('B-060')`, `getByText('Frenos')`, `getByText('"Freno trasero sin respuesta"')`, `getByText('ABIERTA')`, `getByRole('button', {name:'Tomar'})` |
| Etiqueta del tipo | `FRENOS`->"Frenos", `PINCHAZO`->"Pinchazo", `BATERIA`->"Batería", `LUCES`->"Luces", `CADENA`->"Cadena", `OTRO`->"Otro" | texto de la fila |

Los ids B-060 y B-004 aparecen también en "Lista de vehículos": el test siempre acota con `within(seccion)`. Formato: no hay importes.

### UI: errores de negocio

Si `GET /api/incidencias` responde con error (p. ej. 409 `ROL_NO_AUTORIZADO` con `{ code, message }`), la sección muestra un `<p role="alert">` con `{message} ({code})`, o `{code}` si no hay `message` (misma regla que `pantalla-acciones-vehiculo`). Sin CA propio (con `u4` la API no devuelve ese error): no hay escenario. Un fallo de red o respuesta sin `code` deja la lista vacía sin mensaje.

### UI: peticiones `fetch`

| Cuándo | Petición | Respuesta |
|---|---|---|
| Al montar (ya existen) | `GET /api/estaciones`, `GET /api/vehiculos` | 200, arrays (los del design de US-5/US-11) |
| Al montar y al cambiar usuario (ya existe) | `GET /api/prestamos/en-curso`, cabecera `X-Usuario-Id` | 200 `{ "prestamo": null }` |
| Al seleccionar `u4` (nueva) | `fetch('/api/incidencias?estado=ABIERTA', { headers: { 'X-Usuario-Id': 'u4' } })` (cabeceras como objeto plano) | 200 array |

No se hace ninguna petición de incidencias con otros usuarios. "Tomar" no hace petición.

### UI: mock de `fetch` (datos de partida)

Mock por método y URL exacta; una URL o método no previstos lanzan error. `GET /api/estaciones`, `GET /api/vehiculos` y `GET /api/prestamos/en-curso` como en el design de US-11 (en-curso: `{ "prestamo": null }` para cualquier usuario). `GET /api/incidencias?estado=ABIERTA` responde `{ ok: true, status: 200, json: async () => [...] }` con, en este orden:

```json
[
  { "id": "INC-01", "vehiculoId": "B-060", "usuarioId": "u2", "tipo": "FRENOS", "gravedad": "GRAVE", "descripcion": "Freno trasero sin respuesta", "estado": "ABIERTA", "creadaEn": "2026-11-29T09:00:00.000Z", "resueltaEn": null },
  { "id": "INC-T1", "vehiculoId": "B-004", "usuarioId": "u1", "tipo": "LUCES", "gravedad": "LEVE", "descripcion": "Luz trasera no enciende", "estado": "ABIERTA", "creadaEn": "2026-11-30T10:00:00.000Z", "resueltaEn": null }
]
```

Trazabilidad: forma de Incidencia y orden de `reporte-incidencias` ([US-29] CA1 y CA3).

### UI: interacción por escenario

| Escenario | Acciones |
|---|---|
| CA8 | `render(<App />)`; esperar a que cargue "Lista de vehículos"; comprobar que no hay región "Cola del operario" y que `fetch` no recibió ninguna URL que empiece por `/api/incidencias`; `selectOptions('Usuario de demo', 'u4')`; `findByRole('region', {name:'Cola del operario'})`; comprobar las 2 filas y la llamada `GET /api/incidencias?estado=ABIERTA` con `X-Usuario-Id: u4` |

## Tests existentes afectados

- `apps/web/src/test/e1-us-5.test.tsx`, `e2-us-11.test.tsx` y `App.test.tsx`: no se rompen (la sección y su `fetch` solo con `u4`; ninguno selecciona `u4`). Verificar al implementar.
- API: ruta nueva, no hay tests existentes que cambien. `test-creator` crea `apps/api/test/e4-us-29.test.ts` y `apps/web/src/test/e4-us-29.test.tsx`.

## Fuera de alcance de esta historia

- Cambiar el estado de las incidencias (botón "Tomar" funcional, `EN_REPARACION`, `RESUELTA`, `TRANSICION_INVALIDA`): [US-30] y [US-31].
- `GET /api/incidencias` sin `estado`, desempate de filas con igual gravedad e instante.
- Panel de flota (E4 US-32) y la cola de tareas de CR2: otras capacidades; "Cola del operario" aquí es solo la de incidencias.
- Mostrar el error de rol en la UI (sin CA).

## Risks / Trade-offs

- [409 para `ROL_NO_AUTORIZADO`] coherente con el código existente; reversible si el DEV prefiere 422 (cambia CA5 y CA6).
- [Rol en la UI por `USUARIOS`] el rol está duplicado entre `seed.ts` y `App.tsx`; aceptable en el selector de demo sin login.
