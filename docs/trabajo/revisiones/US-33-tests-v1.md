VEREDICTO: WRONG OR AMBIGUOUS SPEC
Historia: US-33 · Spec: openspec/changes/us-33-rebalanceo-tareas/specs/rebalanceo-tareas/spec.md · Vuelta: 1
## Hallazgos
- W5 (sin CA) · openspec/changes/us-33-rebalanceo-tareas/specs/rebalanceo-tareas/spec.md:137 · la regla de idempotencia se enuncia como MUST para RETIRAR (por estación) y RECOGER (por vehículo), pero ningún CA la cubre; CA11, CA12 y CA13 solo cubren REPONER y RECARGAR (apps/api/test/cr2-us-33.test.ts:401-463) → añadir a la spec un CA para no duplicar RETIRAR y otro para no duplicar RECOGER, y después el test correspondiente.
- W1 (CA16) · spec.md:27-31 · la regla «una estación con activa = 0 no genera tareas» se verifica solo con ST-09 sin vehículos (REPONER); no hay CA que cubra que un patinete DISPONIBLE con batería < 20 en una estación inactiva no genere RECARGAR (test:175-190) → ampliar CA16 o añadir un CA con ese caso.

## Comprobaciones realizadas (sin hallazgo)
- Emparejamiento: los 31 CA de la spec (CA1, CA1b, CA2, CA3, CA3b, CA4, CA4b, CA5, CA6, CA6b, CA7, CA8, CA9, CA9b, CA10, CA11, CA12, CA13, CA14, CA14b, CA15, CA16, CA17, CA17b, CA17c, CA18, CA18b, CA19, CA20, CA21) tienen su `it('[US-33] CAn …')` en el fichero de tests, y no hay tests sin CA.
- Valores y códigos: los estados, tipos, prioridades, cantidades, `creada_en`, códigos `ROL_NO_AUTORIZADO`/409 y los 200 de cada escenario coinciden con la spec. Las horas (06:59, 07:00, 22:00, 22:30 Madrid = 05:59Z, 06:00Z, 21:00Z, 21:30Z) son correctas.
- Firmas del design: `evaluarReponer`, `evaluarRetirar`, `necesitaRecarga`, `ordenarCola` y los endpoints `POST /api/rebalanceo/ejecutar` y `GET /api/tareas` coinciden con design.md y con la spec.
- Datos de partida: contrastados con `apps/api/src/seed.ts`. Capacidades, reparto de vehículos por estación, batería de P-017…P-020, B-060 AVERIADO, ST-09 inactiva y usuarios u1/u4/u5 coinciden. Con la semilla sola el proceso crearía solo 3 RECARGAR (P-018, P-019, P-020), como dice el design. Las cuentas de docks (`calcularDisponibilidad`: capacidad − presentes, sin EN_USO ni FUERA_DE_ESTACION) cuadran con CA5, CA6, CA7 y CA18b.
- Falla sin código: `npx vitest run apps/api/test/cr2-us-33.test.ts` no ejecuta ningún test. Falla al importar `../src/domain/rebalanceo.js` ("Cannot find module"), y el resto de endpoints y la tabla `tarea` tampoco existen. Ningún test pasa sin código.
- Alcance: `git diff --name-only main...HEAD` no devuelve ficheros. `git status --porcelain` solo muestra rutas permitidas (apps/api/test/, docs/trabajo/, openspec/) y `.vitest/` (personal, ignorado según la petición). No hay cambios en package.json ni instalación de paquetes.
- Nota: `npx tsc -p apps/api/tsconfig.json --noEmit` da «No errors found», pero ese tsconfig excluye `src/**/*.test.ts` y solo incluye `src`, así que el fichero de tests no se comprueba con tsc. No es un hallazgo de la spec.
- Coherencia con `.claude/memory/decisiones.md`: no hay decisión que contradiga la spec de US-33. La regla de que los datos extra se insertan en el test y no en la semilla (2026-12-02) se cumple.

Recomendación: pasar la spec a `modify-spec` para añadir los CA de idempotencia de RETIRAR y RECOGER y la cobertura de RECARGAR en estación inactiva, y repetir la revisión de tests (v2) tras el cambio.
