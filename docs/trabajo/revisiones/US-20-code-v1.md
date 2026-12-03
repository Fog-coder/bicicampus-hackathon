VEREDICTO: APPROVED
Historia: US-20 · Spec: openspec/changes/us-20-aplicar-bono/specs/tarifa-prestamo/spec.md · Vuelta: 1
## Hallazgos
Ninguno.

Comprobaciones realizadas:
- `npx vitest run apps/api/test/e3-us-20.test.ts`: 8/8 en verde (CA1 a CA8).
- `npm test`: API 119/119 y web 19/19 en verde; los tests existentes (e2-us-7, e2-us-9/10, e3-us-19) no se rompen.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.
- `npm run build`: API y web compilan sin errores.
- Seed idempotente: los bonos se insertan con `INSERT OR IGNORE` dentro de la misma transacción que el resto de la semilla; `BON-01` (u2, PLUS, 2026-11-15..2026-12-14) y `BON-02` (u3, BASICO, 2026-11-01..2026-11-30) coinciden con la spec y con E3 (tabla de bonos y escenario de datos).
- Coherencia con spec y design: `bonoVigente` compara el día de `inicio` en Europe/Madrid con `desde`/`hasta` incluidos; `calcularImporte` aplica 60 minutos gratis para bici con bono, 50 % con redondeo `.5` hacia arriba para patinete PLUS, y tarifa estándar en el resto; `bonoAplicado` se toma del bono vigente al inicio y se guarda en `bono_aplicado`; el endpoint responde `importeCent`, `recargoCent` (0) y `bonoAplicado`. Firmas de `domain/tarifas.ts` conformes al design.
- Estándares: funciones puras con reloj inyectado (el instante llega como parámetro), importes en céntimos enteros, SQL con parámetros (`usuario_id = ?`), tabla `bono` con `CREATE TABLE IF NOT EXISTS` sin migraciones, sin secretos ni dependencias nuevas. Sin cambios en `apps/web/`.
- Mensajes nuevos: ninguno; no hay UI nueva.
