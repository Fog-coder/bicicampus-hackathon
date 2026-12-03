# Coste por épica

Lo rellena `/ciclo` al terminar cada historia (ver `.claude/commands/ciclo.md`, paso 3). El coste sale por diferencia del `Total` de `node .claude/hooks/budget.js report` antes y después de la historia.

**Cómo leer las cifras:**
- `budget.js` mide **toda la máquina**, no solo el ciclo. Si mientras corre `/ciclo` hay otra sesión de Claude activa, su gasto se suma a la historia: las cifras son una cota superior.
- Solo cuenta las sesiones que pasan por la statusline del CLI. Las sesiones de la app de escritorio, donde se diseñaron los agentes, no aparecen aquí: su coste hay que mirarlo en la propia app.
- Vueltas = correcciones en cada bucle: spec (rechazos humanos + specs marcadas como ambiguas), revisión de tests y revisión de código.

## Totales por épica

| Épica | Historias | Coste $ | $ por historia |
|---|---|---|---|
| E1 | 5 de 5 | 7,01 | 1,40 |
| E2 | 6 de 6 | 7,50 | — |
| E3 | 5 de 7 | 5,90 | — |
| E4 | 4 de 7 | 7,06 | — |
| infra | — | 1,47 | — |
| **Total** | | **28,94** | E1 e infra se midieron en otra máquina; E2 en esta (el contador de `budget.js report` se reinició varias veces; US-9 no es medible y no suma: E2 es cota inferior) |

## Historias

| Épica | Historia | Persona | Fecha | Inicio $ | Fin $ | Coste $ | Vueltas spec/tests/código | PR | Notas |
|---|---|---|---|---|---|---|---|---|---|
| infra | antes de `/ciclo` | Ballenarcas | 2026-12-02 | 0,00 | 0,50 | 0,50 | — | — | crear agentes y skills en la sesión del ciclo |
| E1 | US-1 Listar estaciones | Ballenarcas | 2026-12-02 | 0,50 | 2,12 | 1,62 | 1/0/0 | #29 | aprox.: el inicio es de las 17:14, antes de lanzar `/ciclo`; code-reviewer en Sonnet |
| infra | entre US-1 y US-2 | Ballenarcas | 2026-12-02 | 2,12 | 2,62 | 0,50 | — | — | conversación en la sesión del ciclo fuera de `/ciclo` |
| E1 | US-2 Ficha de estación | Ballenarcas | 2026-12-02 | 2,62 | 4,11 | 1,49 | 2/1/0 | #31 | aprox.: el fin se midió después de fusionar |
| E1 | US-3 Buscar vehículos | Ballenarcas | 2026-12-02 | 4,11 | 5,41 | 1,30 | 1/1/0 | #33 | aprox.: anotada a mano; el inicio es el fin de US-2 e incluye la conversación entre ambas |
| E1 | US-4 Batería baja | Ballenarcas | 2026-12-02 | 5,41 | 6,85 | 1,44 | 1/0/0 | #34 | primera historia medida por `/ciclo` desde el inicio; la vuelta de spec fue para decidir preguntas abiertas |
| infra | entre US-4 y US-5 | Ballenarcas | 2026-12-02 | 6,85 | 7,20 | 0,35 | — | — | sin medir en su momento; incluye ~0,27 del paso de historias de US-5 |
| E1 | US-5 Pantalla de estaciones y vehículos | Ballenarcas | 2026-12-02 | 7,20 | 8,36 | 1,16 | 1/1/1 | #39 | solo UI; el inicio se midió tras publicar el issue (el paso de historias, ~0,27, no está incluido); vuelta de spec = CA10 pedido en la puerta 2; tests = error de tipos del build; código = color del semáforo |
| infra | después de US-5 | Ballenarcas | 2026-12-02 | 8,36 | 8,48 | 0,12 | — | — | sin medir en su momento; memoria y PR de US-5 |
| E2 | Historias US-6 a US-11 (paso 1) | jorge | 2026-12-03 | 1,23 | 1,70 | 0,47 | 1/—/— | #43–#48 | story-creator, aprobación y publicación de los 6 issues |
| E2 | US-6 Reservar un vehículo | jorge | 2026-12-03 | 1,70 | 3,18 | 1,48 | 1/1/0 | #49 | vuelta de spec = CA15 (22:00 exacto) pedido en la puerta 2; tests = `message` no comprobado en los 409; incluye arreglar `npm ci` en la máquina |
| E2 | US-7 Desbloquear un vehículo | jorge | 2026-12-03 | 3,33 | 5,51 | 2,18 | 2/1/0 | pendiente | vueltas de spec = decisión sobre R6 en la puerta 2 + spec devuelta por code-reviewer (punto BLOQUEADO y R6 incompletos); tests = CA1 con fila completa y CA17 |
| E2 | US-8 Caducar reservas con el proceso de mantenimiento | jorge | 2026-12-03 | 0,67 | 0,90 | 0,23 | 0/0/0 | #52 | aprox.: el contador de `budget.js report` se reinició (antes 5,51 $, ahora 0,67 $ al empezar); sin vueltas; el revisor no pudo ejecutar tests por `node_modules` incompleto (Node 24, `npm ci --ignore-scripts`) y lo confirma el CI |
| E2 | US-9 Devolver un vehículo en una estación | jorge | 2026-12-03 | 1,00 | 0,77 | n/d | 0/0/0 | #54 | sin vueltas; el contador de `budget.js report` se reinició durante la historia (1,00 → 0,77 $, 1 sesión), así que el coste no es medible; 0,77 $ es cota inferior |
| E2 | US-10 Descontar batería y marcar exceso al devolver | jorge | 2026-12-03 | 0,87 | 1,79 | 0,92 | 0/0/0 | #55 | sin vueltas; corrección de redacción del GIVEN de CA7 tras la revisión de tests (no cuenta como vuelta); code-reviewer no pudo abrir la PR hasta corregirla |
| E2 | US-11 Reservar, desbloquear y devolver desde la pantalla | jorge | 2026-12-03 | 1,85 | 4,07 | 2,22 | 2/1/0 | #56 | API y UI; vueltas de spec = pregunta abierta de CA5 resuelta en la puerta 2 (opción a, endpoint nuevo) + spec devuelta por code-reviewer (título de la ficha para bicis); tests = error de tipos del build en el test web, arreglado sin revisión v3; code-reviewer no ejecutó `vite build` |
| CR1 | US-12 Crear zonas | Ballenarcas | 2026-12-03 | 8,97 | 10,02 | 1,05 | 1/1/0 | #67 | historias (paso 1) de CR1 y publicación aparte, ~0,49 $ (8,48 → 8,97); vuelta de spec = cambio de id `Z-<NN>`/`Z-04` pedido en la puerta 2; vuelta de tests = falso positivo por `.claude/launch.json` (ver lecciones) |
| CR1 | US-13 Devolver un patinete en zona libre | Ballenarcas | 2026-12-03 | 10,16 | 11,70 | 1,54 | 1/0/0 | #73 | modifica US-9; vuelta de spec = CA12 y CA13 pedidos en la puerta 2 (preguntas abiertas); tests v1 OK; ajuste de `[US-7] CA1` por la columna nueva fuera de bucle |
| E3 | US-19 Calcular el importe del préstamo al devolver | Ballenarcas | 2026-12-03 | 4,91 | 2,00 | n/d | 1/0/0 | #71 | historias (paso 1) de E3 y publicación aparte, ~0,74 $ (4,17 → 4,91); sin medir: el contador de `budget.js report` se reinició (4,91 → 2,00 $, 1 sesión), 2,00 $ es cota inferior; vuelta de spec = preguntas abiertas de CA6 resueltas en la puerta 2 (CA6 pasa a US-25); tests y código sin vueltas; ajuste mínimo de e2-us-7 por las columnas nuevas |
| CR1 | US-14 Excluir de disponibilidad y de reserva los patinetes fuera de estación | Ballenarcas | 2026-12-03 | 12,35 | 13,28 | 0,93 | 1/0/0 | #84 | modifica US-1, US-6 y US-7 (un change, tres specs); vuelta de spec = pregunta abierta sobre CA3 y CA4 resuelta en la puerta 2 (opción a, regresión); un solo fichero de código |
| E3 | US-20 Aplicar el bono vigente al inicio del préstamo | Ballenarcas | 2026-12-03 | 2,13 | 3,30 | 1,17 | 2/1/0 | #74 | vuelta de spec = pregunta abierta de `bonoAplicado` con BASICO en patinete resuelta en la puerta 2 (opción a) + spec devuelta por code-reviewer (cifra errónea 150 → 200 en CA6); vuelta de tests = revisión v1 'spec incorrecta' y v2 OK; código sin vueltas; el total de E3 solo suma US-20 (US-19 no es medible) |
| E3 | US-21 Limitar el cobro al tope diario | Ballenarcas | 2026-12-03 | 4,06 | 5,68 | 1,62 | 2/1/0 | #86 | vuelta de spec = CA4 (UI) movido a US-25 y CA3 corregido en la puerta 2 + spec devuelta por code-reviewer (CA3 pasaba sin código; control positivo añadido); vuelta de tests = revisión v1 'spec incorrecta' y v2 OK; código sin vueltas; el total de E3 solo suma US-20 y US-21 (US-19 no es medible) |
| E4 | Historias US-26 a US-32 (paso 1) | Ballenarcas | 2026-12-03 | 5,17 | 5,68 | 0,51 | 0/—/— | #75–#81 | story-creator, aprobación sin cambios y publicación de los 7 issues |
| E4 | US-26 Reportar una incidencia sobre un vehículo | Ballenarcas | 2026-12-03 | 5,68 | 6,90 | 1,22 | 0/0/0 | #82 | solo API; sin vueltas (spec aprobada a la primera en la puerta 2); crea la tabla `incidencia` que comparten US-27 a US-32 |
| CR1 | US-15 Ver y filtrar en el catálogo los patinetes fuera de estación | Ballenarcas | 2026-12-03 | 13,42 | 14,49 | 1,07 | 1/0/0 | #87 | modifica US-3 y US-4; vuelta de spec = CA5 (`reservable = false`) pedido en la puerta 2; spec-creator ya contrastó los CA con el código (lección de US-14) y CA3 lleva un control que falla en rojo, sin excepción |
| E3 | US-22 Aplicar el recargo por exceso de uso | Ballenarcas | 2026-12-03 | 6,12 | 7,49 | 1,37 | 1/0/0 | #89 | vuelta de spec = CA2 de la historia reescrito en la puerta 2 (opción A) por no distinguir la regla; tests y código sin vueltas; el total de E3 suma US-20, US-21 y US-22 (US-19 no es medible) |
| CR1 | US-17 Recoger un vehículo y devolverlo a una estación | Ballenarcas | 2026-12-03 | 14,65 | 15,87 | 1,22 | 0/0/1 | #88 | spec nueva `recogida-vehiculo`; sin vueltas de spec (CA7 mantenido y preguntas abiertas resueltas en la puerta 2); código = orden del 404 antes del rol (v1 de código) |
| E4 | US-27 Poner el vehículo en avería por una incidencia grave | Ballenarcas | 2026-12-03 | 7,57 | 9,21 | 1,64 | 0/0/0 | #85 | solo API; sin vueltas (spec aprobada a la primera en la puerta 2); modifica `reporte-incidencias` y `devolucion-vehiculo` (R10) |
| E3 | US-23 Bloquear al usuario por excesos repetidos | Ballenarcas | 2026-12-03 | 7,63 | 9,37 | 1,74 | 1/0/0 | #96 | vuelta de spec = CA5 (UI) movido a US-25 y CA2 aceptado como regresión en la puerta 2; tests y código sin vueltas; el total de E3 suma US-20 a US-23 (US-19 no es medible) |
| E4 | US-28 No cobrar el viaje si el titular reporta una avería grave | Ballenarcas | 2026-12-03 | 10,02 | 11,70 | 1,68 | 0/0/0 | #90 | solo API; sin vueltas (spec aprobada a la primera en la puerta 2); modifica `tarifa-prestamo` (R7); conflicto textual previsto con la rama `us-22-recargo-exceso` en `routes/prestamos.ts` |
| CR1 | US-16 Cobrar el recargo de devolución libre | Ballenarcas | 2026-12-03 | 16,03 | 17,25 | 1,22 | 0/0/0 | #91 | aplazada en la puerta 1 y retomada a las 16:45; modifica `tarifa-prestamo`; preguntas abiertas (opción B, NULL) resueltas en la puerta 2; tras APPROVED hubo que corregir el formato del delta para archivar (no cuenta como vuelta) |
| CR1 | **Total CR1** (US-12 a US-17, incluye historias y publicación) | Ballenarcas | 2026-12-03 | 8,48 | 17,25 | 8,77 | 4/1/1 | #67, #73, #84, #87, #88, #91 | vueltas de spec: US-12, US-13, US-14, US-15 (decisiones pedidas en la puerta 2); tests: US-12 (falso positivo); código: US-17 |
| E4 | US-29 Consultar la cola de incidencias | Ballenarcas | 2026-12-03 | 17,43 | 18,49 | 1,06 | 0/1/0 | #78 | API y UI; spec aprobada a la primera en la puerta 2; vuelta de tests = falta la prueba unitaria de `ordenarCola` del design (v1) y falso positivo por `.claude/launch.json`; code-writer no pudo lanzar `npm run build` (lo ejecutó el orquestador); PR #97 |
| E4 | **Total E4** (US-26 a US-29, incluye historias y publicación) | Ballenarcas | 2026-12-03 | — | — | 6,11 | 0/1/0 | #75–#78, #82, #85, #90 | suma de las filas de E4 de esta máquina (0,51 + 1,22 + 1,64 + 1,68 + 1,06); sin vueltas de spec; solo suma las historias hechas hasta ahora (US-30 a US-32 pendientes) |
| E4 | US-30 Cambiar el estado de una incidencia (API) | Ballenarcas | 2026-12-03 | 12,30 | 14,31 | 2,01 | 1/0/0 | #98 | solo API (CA1 a CA6); el CA7 (UI, botón "Tomar") queda aplazado a un change aparte hasta que US-29 (otra persona) esté en main y el issue #79 sigue abierto (la PR usa `Refs #79`); vuelta de spec = decisión de la persona en la puerta 2 sobre la dependencia con US-29 (opción A); tests y código sin vueltas |
