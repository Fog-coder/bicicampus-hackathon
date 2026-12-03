VEREDICTO: APPROVED
Historia: US-30 · Spec: openspec/changes/us-30-estado-incidencia/specs/reporte-incidencias/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

Comprobaciones realizadas:
- `npm test`: apps/api 25 ficheros / 212 tests en verde (incluye e4-us-30.test.ts: CA1, CA2, CA3, CA4, CA5, CA6, CA3b, CA6b); apps/web 3 ficheros / 19 tests en verde.
- `npm run build`: tsc de API y build de web correctos.
- Alcance: `git status --porcelain` solo muestra cambios en apps/api/src/domain/incidencias.ts, apps/api/src/routes/incidencias.ts, apps/api/test/e4-us-30.test.ts, docs/trabajo/revisiones/ y openspec/changes/us-30-estado-incidencia/. `git diff --name-only main...HEAD` vacío. Nada en apps/web (CA7 aplazado, como decide design).
- Transiciones: `validarCambioEstado` permite solo ABIERTA→EN_REPARACION y EN_REPARACION→RESUELTA; resto (incluido mismo estado, reapertura y vuelta atrás) → TRANSICION_INVALIDA. Rol distinto de OPERARIO → ROL_NO_AUTORIZADO antes que la transición (CA6b). Función pura, sin BD ni reloj.
- Ruta PATCH /api/incidencias/:id: orden cabecera → usuario → rol (409) → incidencia (404) → cuerpo zod (422) → transición (409), conforme a design decisión 4. Errores con { code, message } y message en castellano no vacío.
- resueltaEn = now().toISOString() solo con destino RESUELTA; null con EN_REPARACION. Solo se hace UPDATE de estado y resuelta_en; no se toca vehiculo, reserva ni prestamo (R11 es de US-31).
- Cuerpo validado con zod (`schemaEstado`), SQL con parámetros, sin secretos.
- Sin cambios en schema.sql ni en seed.
- Sin requisitos de E0 que incumplir en la API (sin mapa, GPS, login ni tiempo real).
