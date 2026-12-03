# Design

## Context

Épica E4 (`docs/epicas/E4.md`), historia [US-28] (issue #77), regla R7 primera frase; cobro de la épica E3 (R3 tope, R4 recargo). Modifica la capacidad `tarifa-prestamo` ([US-19], [US-20], [US-21]) en el mismo endpoint `POST /api/prestamos/:id/devolver`. Reutiliza la tabla `incidencia` ([US-26]) y la avería de [US-27]. Spec: `specs/tarifa-prestamo/spec.md`. Historia solo API; sin endpoints, errores, columnas ni datos semilla nuevos.

## Goals / Non-Goals

**Goals:** que el viaje no se cobre (`importeCent = 0`, `recargoCent = 0`) cuando el titular reporta una `GRAVE` sobre su vehículo durante el préstamo; regla en una función pura.

**Non-Goals:** el recargo por exceso en sí ([US-22]; hoy `recargoCent` es 0 fijo), el bloqueo por excesos ([US-23]), "Mi cuenta" ([US-25]), cambiar el estado del vehículo al devolver (ya hecho en [US-27]).

## Decisions

1. **Spec: `modify-spec` sobre `tarifa-prestamo`, requisito ADDED.** Misma capacidad y mismo endpoint (cobro al devolver). No se modifican R1, R2 ni R3: el requisito nuevo dice expresamente que prevalece sobre ellos solo cuando se cumple su condición (mismo patrón que [US-21] sobre [US-20]). `devolucion-vehiculo` y `reporte-incidencias` no cambian: la forma del Prestamo de la respuesta es la misma.
2. **Qué es "el titular reporta"** (propuesta de la puerta 1): existe una fila `incidencia` con `usuario_id` = titular del préstamo, `vehiculo_id` = vehículo del préstamo, `gravedad = 'GRAVE'` y `creada_en >= prestamo.inicio`. Razones:
   - **Titular y vehículo:** R7 habla del titular y de "su" préstamo; otro usuario o otro vehículo no lo es (CA5, CA2b c).
   - **`creada_en >= inicio`, inclusivo:** el préstamo siempre está `EN_CURSO` hasta la devolución, así que "mientras está `EN_CURSO`" equivale a "desde el inicio"; no hace falta cota superior (una incidencia no puede ser posterior a `now`). Es inclusivo porque con el reloj inyectado fijo el desbloqueo y el reporte comparten instante (US-27 CA6: ambos a las 09:10), y a la persona que reporta en el mismo segundo en que desbloquea hay que tratarla como durante el préstamo. Una `GRAVE` del mismo usuario y vehículo anterior al préstamo (p. ej. un préstamo previo del mismo vehículo, ya reparado) no cuenta (CA2b a). `INC-01` (B-060, u2, 29-nov) no puede afectar a ningún préstamo de B-060 por esto y porque B-060 está `AVERIADO` en la semilla.
   - **El `estado` no importa:** si el operario ya la ha pasado a `RESUELTA` antes de devolver, el titular ya la reportó durante el viaje y el viaje no se cobra (CA2b d). Por eso `titularReportoGrave` no recibe `estado`.
3. **Orden respecto a `calcularImporteBase`:** el cálculo no cambia. En la ruta se calculan, como hasta ahora, `minutos`, bono (`bonoVigente`), `calcularImporte` y `aplicarTope`; la regla R7 va la última y sustituye el resultado por 0. Así prevalece sobre bono, tope y sobre el recargo de [US-22] sin tocar sus funciones, y `bonoAplicado`, `minutos` y `excedido` siguen calculándose igual. Esquema en la ruta:
   ```ts
   const sinCargo = titularReportoGrave(incidenciasVehiculo, { usuarioId, vehiculoId, inicio });
   const importeCent = sinCargo ? 0 : aplicarTope(importeCalculado, totalPagadoDia(...));
   const recargoCent = 0; // hoy fijo; cuando [US-22] calcule el recargo, con sinCargo seguirá siendo 0
   ```
   La función pura no necesita `now`: la única cota temporal es `inicio` (ya un `Date` de la fila). El reloj inyectado solo interviene, como antes, en `minutos`.
4. **Bonos:** no hay "consumo" de bono en E3: un bono es un rango de fechas (`desde`..`hasta`) y no se gasta. Por tanto, un viaje sin cargo por avería no afecta a ningún bono. `bonoAplicado` sigue siendo el bono vigente al inicio (R2), también con `importeCent = 0` (mismo criterio que `BASICO` en patinete en [US-20], donde se registra aunque no cambie el importe). Se verifica en CA2c.
5. **`excedido`:** no cambia. Es un hecho de duración (E2 R12: `minutos > 240`) y sirve a la penalización de E3 R5 ([US-23]); R7 solo habla de importe y recargo. Se verifica en CA3 (`excedido = true`). Riesgo aceptado: un viaje de más de 4 h con avería grave sigue contando como exceso para el bloqueo; si el DEV prefiere que no cuente, es un cambio de R5 (otra historia).
6. **Tope diario:** el préstamo sin cargo se guarda con `importe_cent = 0`, así que `totalPagadoDia` ([US-21]) lo cuenta como 0 y no consume tope. Consecuencia derivada de la lectura de `importe_cent`, sin escenario propio.
7. **Devolución en zona:** el cálculo de importe es el mismo para `{ estacionId }` y `{ zonaId }`, y R7 no distingue; por eso el requisito cubre ambas y CA2c usa `{ zonaId }`. No se aserta el estado del vehículo tras la devolución en zona (la `GRAVE` sin resolver en una devolución libre sigue pendiente de decidir desde [US-27]).
8. **Tests existentes revisados (lecciones de US-13, US-19 y US-21):** ninguno se rompe y ninguno hay que editar.
   - `e3-us-19`, `e3-us-20` y `e3-us-21` insertan préstamos con B-001, B-002, P-001 y P-002 (el de `e3-us-21` además B-003 para las filas FINALIZADAS previas, que no se devuelven) y no insertan filas `incidencia`; la única incidencia es `INC-01` de B-060 (u2, 29-nov), vehículo que ninguno devuelve. `titularReportoGrave` da `false` en todos y los importes no cambian.
   - `e4-us-27` CA6 y CA7 (B-006, u1, 12 minutos): CA6 reporta `FRENOS` y ahora `importeCent` sería 0, pero era 0 también antes (bici de 12 minutos, gratis) y el test no lee `importe_cent` ni `recargo_cent`; CA7 reporta `LUCES` (leve, sin efecto). Siguen pasando.
   - `e4-us-26` solo reporta (no devuelve); `e2-us-9`, `e2-us-10`, `e2-us-11`, `cr1-us-13` no crean incidencias; `e2-us-7` compara la fila `prestamo` con `toEqual` pero solo tras desbloquear (sin devolver), y esta historia no añade columnas.
   - `test-creator` debe crear `apps/api/test/e4-us-28.test.ts`.
9. **CA1 no basta para fallar sin código:** en una bici de 12 minutos `importeCent = 0` y `recargoCent = 0` ya salen hoy. Por eso CA1 lleva una comprobación de control con 46 minutos (que sí falla sin código). CA1b, CA2b y CA2c son escenarios de apoyo que fijan las decisiones 2 y 4 (como CA3b o CA6b en otras specs); la historia #77 tiene cinco criterios y estos tres no añaden criterios nuevos, solo comprueban la interpretación de "titular reporta". Si el DEV prefiere que pasen a ser CA6 a CA8 de la historia, hay que editar el issue (no la épica).

## Interfaz y datos de prueba

### Endpoint

`POST /api/prestamos/:id/devolver` (existente; specs `devolucion-vehiculo` y `tarifa-prestamo`), cabecera `X-Usuario-Id`, cuerpo `{ "estacionId": "ST-05" }` (o `{ "zonaId": "Z-01" }` en CA2c). Respuesta 200: Prestamo con `importeCent`, `recargoCent` y `bonoAplicado` como hasta ahora; con la regla, `importeCent = 0` y `recargoCent = 0`. No hay errores de negocio nuevos (la regla reduce el importe, no rechaza). `:id` es el `id` del préstamo (en CA1 a CA5 sale de la respuesta 201 de `desbloquear`; en CA2b y CA2c es `PRE-T1`).

### Función pura (`apps/api/src/domain/incidencias.ts`)

```ts
export function titularReportoGrave(
  incidencias: { vehiculoId: string; usuarioId: string; gravedad: GravedadIncidencia; creadaEn: Date }[],
  prestamo: { usuarioId: string; vehiculoId: string; inicio: Date },
): boolean;
// true si alguna es GRAVE, del titular (usuarioId), sobre el vehículo del préstamo y con creadaEn >= inicio (comparación por getTime()).
// No recibe estado: una GRAVE RESUELTA cuenta igual. Sin `now`.
```

La ruta lee `SELECT vehiculo_id, usuario_id, gravedad, creada_en FROM incidencia WHERE vehiculo_id = ?` (con `vehiculo_id` = el del préstamo; amplía la consulta ya existente de `estadoAlDevolver`, que lee `gravedad, estado`), convierte `creada_en` e `inicio` a `Date` y aplica la regla como en la decisión 3. Para CA1b el test pasa `new Date('...')`.

### Datos de partida

**CA1, CA2, CA3, CA4, CA5 (vía API, como [US-27] CA6/CA7):** `openDb(':memory:')`, `seed(db)`, `createApp(db, () => reloj.ahora)` con `reloj.ahora = new Date('2026-12-01T09:10:00+01:00')` (`08:10Z`). Sin filas a mano: u1 `POST /api/vehiculos/B-006/desbloquear` (201, guardar `id`), la incidencia con `POST /api/vehiculos/B-006/incidencias` y, antes de devolver, el test fija `reloj.ahora`. Semilla usada: B-006 bici `DISPONIBLE` en `ST-01`; `ST-05` activa con docks libres (8 de 12 ocupados); u1 y u2 `USUARIO` (u1 sin bono); `prestamo` vacía tras `seed(db)`. Cada variante de "control" se ejecuta en una BD nueva con la misma secuencia (como `devolverConIncidencia` en `e4-us-27.test.ts`). El test lee `SELECT importe_cent, recargo_cent, excedido FROM prestamo WHERE id = ?`.

| Escenario | Incidencia reportada (09:10, vía API) | `reloj.ahora` al devolver | Esperado |
|---|---|---|---|
| CA1 | u1 B-006 `FRENOS` "Frenos sin respuesta" | 09:22 (`08:22Z`, 12 min); control en BD nueva: 09:56 (`08:56Z`, 46 min) | `importeCent` 0, `recargoCent` 0, `bonoAplicado` null, `excedido` false, fila 0 y 0; control: 46 min, `importeCent` 0 |
| CA2 | u1 B-006 `PINCHAZO` "Rueda delantera pinchada" | 09:56 (46 min) | 0 y 0; fila 0 y 0 |
| CA3 | u1 B-006 `FRENOS` "Frenos sin respuesta" | 13:30 (`12:30Z`, 260 min) | `excedido` true, 0 y 0; fila `excedido` 1, 0 y 0 |
| CA4 | u1 B-006 `LUCES` "Luz trasera floja"; control (BD nueva): `FRENOS` "Frenos sin respuesta" | 09:56 (46 min) | `importeCent` 100, `recargoCent` 0; control `importeCent` 0 |
| CA5 | u2 B-006 `FRENOS` "Frenos sin respuesta" (u2 reporta tras el desbloqueo de u1); control (BD nueva): u1 en lugar de u2 | 09:56 (46 min) | `importeCent` 100; control `importeCent` 0 |

**CA2b y CA2c (filas insertadas tras `seed(db)`, como [US-21]):** reloj `2026-12-01T08:50:00.000Z` (09:50 Madrid). Fila `prestamo` PRE-T1 EN_CURSO: `id = 'PRE-T1'`, `codigo = 'BC-T001'`, `estacion_origen_id = 'ST-01'`, `estacion_destino_id = NULL`, `fin = NULL`, `minutos = NULL`, `estado = 'EN_CURSO'`, `excedido = 0`, `importe_cent`, `recargo_cent` y `bono_aplicado` NULL; el vehículo se pasa a `EN_USO` con `estacion_id = NULL` (`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`). Fila `incidencia`: `INSERT INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en)` con `id = 'INC-T1'`, `tipo = 'FRENOS'`, `gravedad = 'GRAVE'`, `descripcion = 'Frenos sin respuesta'`.

| Escenario | `prestamo` PRE-T1 | `incidencia` INC-T1 | Devolución | Esperado |
|---|---|---|---|---|
| CA2b (a) | u1, B-001, `inicio` `2026-12-01T08:04:00.000Z` (46 min) | u1, B-001, `ABIERTA`, `creada_en` `2026-12-01T08:03:59.999Z` | u1 `{ "estacionId": "ST-05" }` | `importeCent` 100 |
| CA2b (b) | igual | u1, B-001, `ABIERTA`, `creada_en` `2026-12-01T08:04:00.000Z` | igual | `importeCent` 0, `recargoCent` 0 |
| CA2b (c) | igual | u1, B-002, `ABIERTA`, `creada_en` `2026-12-01T08:30:00.000Z` | igual | `importeCent` 100 |
| CA2b (d) | igual | u1, B-001, `RESUELTA`, `creada_en` `2026-12-01T08:30:00.000Z`, `resuelta_en` `2026-12-01T08:40:00.000Z` | igual | `importeCent` 0, `recargoCent` 0 |
| CA2c | u2, P-001, `inicio` `2026-12-01T08:40:00.000Z` (10 min) | u2, P-001, `ABIERTA`, `creada_en` `2026-12-01T08:41:00.000Z`; control (BD nueva): `tipo` `LUCES`, `gravedad` `LEVE` | u2 `{ "zonaId": "Z-01" }` (Z-01 `LIBRE`; u2 sin devoluciones libres previas) | `importeCent` 0, `recargoCent` 0, `bonoAplicado` `"PLUS"` (`BON-01` de u2, vigente el 1-dic), `estacionDestinoId` null; fila 0, 0 y `'PLUS'`; control: `importeCent` 100 (200 x 50 %), `bonoAplicado` `"PLUS"` |

Cifras recalculadas a mano: bici 46 min = 50 x ceil(16 / 15) = 100; bici 260 min = 50 x ceil(230 / 15) = 800, tope diario 600 (u1 sin pagos previos); bici 12 y 30 min gratis; patinete 10 min = 50 + 10 x 15 = 200, con `PLUS` 100; 08:10Z a 08:22Z = 12 min, a 08:56Z = 46 min, a 12:30Z = 260 min (`minutos > 240` → `excedido`); 08:04Z a 08:50Z = 46 min; 08:40Z a 08:50Z = 10 min.

**CA1b:** sin BD; valores en la spec.

No hay UI en esta historia.

## Risks / Trade-offs

- **`excedido` se mantiene** (decisión 5): el viaje sin cargo por avería sigue contando para el bloqueo de E3 R5 si superó las 4 h. A ratificar por el DEV.
- **`bonoAplicado` con importe 0 por avería** (decisión 4): se registra el bono vigente aunque el importe sea 0 por otra causa; consistente con [US-20]. A ratificar por el DEV.
- **Integración con [US-22]:** el recargo aún no existe (`recargoCent` fijo 0). Cuando se implemente, [US-22] debe respetar que `sinCargo` lo deja en 0; la spec lo exige ya (CA3 falla en importe, no en recargo, hasta entonces).
- **Dos devoluciones en paralelo** no afectan: la lectura de `incidencia` y la escritura van en el mismo manejador síncrono de better-sqlite3.
