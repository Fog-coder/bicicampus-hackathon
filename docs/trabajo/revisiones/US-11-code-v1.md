VEREDICTO: APPROVED
Historia: US-11 · Spec: openspec/changes/us-11-acciones-vehiculo-pantalla/specs/pantalla-acciones-vehiculo/spec.md (y specs/devolucion-vehiculo/spec.md) · Vuelta: 1
## Hallazgos

Sin hallazgos.

Comprobaciones realizadas:
- Tests de US-11: `npx vitest run apps/api/test/e2-us-11.test.ts` 4/4 en verde (CA5a-CA5d); `npx vitest run --root apps/web src/test/e2-us-11.test.tsx` 8/8 en verde (CA1-CA8).
- Suite completa `npm test`: API 11 ficheros / 99 tests en verde (incluye US-6..US-10 y E1); web 3 ficheros / 19 tests en verde (incluye US-5 `e1-us-5.test.tsx`).
- Tipos: `npx tsc -p apps/api/tsconfig.json --noEmit` y `npx tsc -p apps/web/tsconfig.json --noEmit` sin errores (el primer paso de `build` de apps/web). `vite build` no se ejecutó (fuera de los comandos permitidos).
- Endpoint `GET /api/prestamos/en-curso` (apps/api/src/routes/prestamos.ts): solo lee, SQL con parámetros, cabecera validada con zod, 422 `VALIDATION_ERROR` con `message` para cabecera ausente o usuario desconocido, `estacionDestinoId`/`fin`/`minutos` a null, `excedido` booleano, filtra por `EN_CURSO` y usuario. Coincide con la spec de devolucion-vehiculo y con design.md.
- Acciones de App.tsx: ficha con datos de la fila (sin petición), título con y sin batería según `bateria`, reservar con cabecera `X-Usuario-Id`, desbloquear con bloque "Tu préstamo", textos de error (BATERIA_INSUFICIENTE exacto, `<message> (<code>)` o `<code>`) en `<p role="alert">`, devolver con `Content-Type` y cuerpo `{"estacionId":…}`, selector "Devolver en" sin opción vacía y por defecto la primera estación. Coincide con CA1-CA8.
- Cronómetro: `formatearDuracion` segundos enteros hacia abajo, dos dígitos por campo, mínimo 00:00:00; intervalo limpiado al desmontar; `key={prestamo.id}`.
- Estilo (implement-web §7b): sin `style={{…}}` ni `.css` nuevo; cada elemento de la tabla de §7b lleva su clase (panel, filtros, cifra, etiqueta, boton, boton-primario, alerta). Los `<p>` de texto plano no tienen fila en la tabla.
- Accesibilidad: labels asociados con `<label>` envolvente, `<section aria-label>` para las regiones, `role="alert"` en los avisos, botones con texto visible; contraste de `.alerta` (#b42318 sobre #fde4e1) y de los botones suficiente. Sin `aria-live` en el cronómetro (no satura al lector de pantalla).
- E0: castellano; sin importes; `Europe/Madrid` no aplica a esta capa (el cálculo del cronómetro es de presentación, y la API no calcula horas nuevas); sin mapa ni GPS; el cronómetro lo exige CA5 de la spec.
- Estándares: sin dependencias nuevas (package.json y apps/web/package.json sin cambios en `git status`); sin secretos; sin importes en céntimos afectados.
- Alcance: `git status --porcelain` solo muestra apps/api/src/routes/prestamos.ts, apps/web/src/App.tsx, tests de US-11, informes de tests y `openspec/changes/us-11-acciones-vehiculo-pantalla/`. `git diff --name-only main...HEAD` vacío.
- Vehículos sin estación: `GET /api/vehiculos` hace JOIN con `estacion`, así que `estacionId` nulo no llega a la ficha.
