VEREDICTO: APPROVED
Historia: US-22 · Spec: openspec/changes/us-22-recargo-exceso/specs/tarifa-prestamo/spec.md · Vuelta: 1
## Hallazgos
(ninguno)

## Verificación realizada
- `npm test` (workspaces api y web): API 20 ficheros / 171 tests en verde, incluido `apps/api/test/e3-us-22.test.ts` (5 de 5: CA1, CA2, CA3, CA3b, CA3c). Web 3 ficheros / 19 tests en verde.
- `npm run build`: compila API (tsc) y web (vite build) sin errores.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.
- No se tocó `apps/web/`, así que no aplica `tsc` de web.
- Recargo fuera del tope: en `routes/prestamos.ts` `importeCent = aplicarTope(importeCalculado, totalPagadoDia(...))` y `recargoCent = calcularRecargo(excedido)` se calculan por separado; `pagadoHoy` suma solo `importe_cent` (`totalPagadoDia`), así que el recargo no entra en el tope ni en `pagadoHoy`.
- `totalCent = importeCent + recargoCent` solo aparece en el `res.json` (línea 342); no hay columna nueva ni `UPDATE` con total. El esquema solo tiene `recargo_cent` (ya existente).
- `excedido`: se calcula una vez con `superaLimite(inicio, instante)` (`domain/prestamos.ts:128`, `fin - inicio > 240 min`, estricto), el mismo criterio que usan el mantenimiento R12 y la devolución; la ruta no lo recalcula ni tiene otro umbral. `recargoCent` se deriva de ese mismo valor con `calcularRecargo(excedido)`.
- `calcularRecargo(excedido: boolean): number` devuelve `RECARGO_EXCESO_CENT` (500) o 0; céntimos enteros; sin reloj (función pura); constante exportada con el valor de E3 R4 (5,00 €).
- Sin errores de negocio nuevos, sin UI, sin endpoints nuevos (coherente con design).
- Seguridad: la entrada del endpoint no cambia (zod ya existente); las consultas SQL siguen con parámetros `?`.
- Estándares: código en castellano en comentarios; sin `style` ni dependencias nuevas.

## Nota no bloqueante
- `openspec/specs/tarifa-prestamo/spec.md` (R1) conserva la frase "En esta historia `recargoCent` = 0" hasta que se archive el change. El requisito nuevo dice que la sustituye y los escenarios de R1 siguen dando 0; al archivar conviene que esa frase quede marcada como superada (ya indicado en la revisión de tests).
