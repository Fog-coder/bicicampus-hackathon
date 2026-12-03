VEREDICTO: APPROVED
Historia: US-28 · Spec: openspec/changes/us-28-sin-cobro-averia-titular/specs/tarifa-prestamo/spec.md · Vuelta: 1

## Hallazgos
Ninguno.

## Verificación
- `npm test`: API 21 ficheros y 185 tests en verde (incluye `apps/api/test/e4-us-28.test.ts`, 8 de 8); web 3 ficheros y 19 tests en verde.
- `npm run build`: API (`tsc`) y web (`vite build`) sin errores.
- `apps/web/` no cambia, así que no aplica `tsc -p apps/web`.
- Regla R7 aplicada como última (`apps/api/src/routes/prestamos.ts`, `sinCargo ? 0 : importeTope`): `importeCent` y `recargoCent` a 0; `bonoAplicado`, `minutos` y `excedido` se calculan igual que antes.
- Ambas ramas (`{ estacionId }` y `{ zonaId }`) pasan por el mismo cálculo, así que la regla cubre las dos.
- `titularReportoGrave` (`apps/api/src/domain/incidencias.ts`): función pura, sin `now` ni `estado`; filtra por `usuarioId`, `vehiculoId`, `gravedad === 'GRAVE'` y `creadaEn.getTime() >= inicio.getTime()` (inclusivo).
- La ruta lee `incidencia` por `vehiculo_id` y convierte `creada_en` a `Date`; `creada_en` se guarda como `toISOString()` (`routes/incidencias.ts`), así que el parseo es fiable.
- Esquema sin cambios (`schema.sql` no aparece en `git status`).
- Sin dependencias nuevas, sin secretos, sin SQL concatenado (consultas con `?`).
- Céntimos enteros; sin UI en esta historia, así que no aplican las reglas de castellano, labels ni estilo web.

## Aviso de conflicto previsible con origin/us-22-recargo-exceso (informativo, no bloquea)
- `git fetch` trae `origin/us-22-recargo-exceso` (decc919..b7ccd74). Esa rama cambia en `routes/prestamos.ts` la línea `const recargoCent = 0;` por `calcularRecargo(excedido)`, cambia la línea de `importeCent` y añade `totalCent` a la respuesta.
- Nuestro cambio toca las mismas líneas (`importeCent` y `recargoCent` del bloque de cobro), así que el merge con US-22 tendrá conflicto textual. Hay que resolverlo a mano; no lo he comprobado con `git merge-tree` porque ese comando no está en la lista permitida, y el análisis se ha hecho con `git diff main...origin/us-22-recargo-exceso`.
- Resolución esperada al fusionar US-22 después de US-28: `const recargoCent = sinCargo ? 0 : calcularRecargo(excedido);`. Así R7 sigue prevaleciendo también sobre el recargo. `totalCent = importeCent + recargoCent` sigue siendo coherente porque con `sinCargo` ambos valen 0.
- El cambio de US-22 de `tarifas.ts` y `vehiculos.ts` no afecta a los ficheros de US-28.
