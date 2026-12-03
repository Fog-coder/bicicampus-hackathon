# Proposal

## Why

CR2 pide que el sistema avise al operario con una cola de tareas ordenada por urgencia: reponer donde faltan vehículos reservables, retirar donde sobran, recoger los patinetes fuera de estación y recargar los de batería baja (historia [US-33], issue #92, `docs/epicas/CR2.md` W1-W6 y W10). Hoy no existe ninguna tarea ni proceso que las genere.

## What Changes

- Nueva tabla `tarea` y un proceso de rebalanceo con el reloj inyectado, solo entre 07:00 y 22:00 (Europe/Madrid), que evalúa cada estación activa y genera tareas `REPONER`, `RETIRAR`, `RECOGER` y `RECARGAR`.
- Cantidad y prioridad (`ALTA`/`MEDIA`/`BAJA`) según W2, W3 y W6, con umbrales exactos (sin redondeos).
- Idempotencia (W5): no se duplica una tarea abierta (`PENDIENTE` o `ASIGNADA`) del mismo tipo para la misma estación o el mismo vehículo.
- Cancelación (W10) de las tareas `PENDIENTE` cuya condición ya no se cumple; las `ASIGNADA` no se tocan.
- Orden de la cola por prioridad y antigüedad (W6).
- Endpoints: `POST /api/rebalanceo/ejecutar` (sin cabecera ni cuerpo, 200 también fuera de horario) y `GET /api/tareas` (`OPERARIO` y `GESTOR`; `USUARIO` 409 `ROL_NO_AUTORIZADO`).
- Fuera de esta historia: tomar y completar tareas (US-34), KPI del panel (US-35), la pantalla (US-36) y W10 para `RETIRAR` y `RECOGER`.

## Capabilities

### New Capabilities
- `rebalanceo-tareas`: generación, priorización, idempotencia y cancelación de tareas del operario por el proceso de rebalanceo.

### Modified Capabilities

## Impact

- `apps/api/src/schema.sql` (tabla `tarea`), `apps/api/src/domain/rebalanceo.ts` (funciones puras nuevas), un router nuevo montado en `createApp` y, si se decide así, cambios en `routes/mantenimiento.ts`. Reutiliza `calcularDisponibilidad` (`domain/estaciones.ts`) y el horario `[07:00, 22:00)` de `dentroDeHorario` (`domain/reservas.ts`) sin modificar sus specs.
