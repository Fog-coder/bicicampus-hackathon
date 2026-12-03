# Proposal

## Why

Épica E4 (`docs/epicas/E4.md`), historia [US-30] (issue #79), reglas R8 (solo el `OPERARIO` cambia el estado de las incidencias) y R9 (ciclo `ABIERTA` → `EN_REPARACION` → `RESUELTA`, sin saltos ni vuelta atrás). Hoy las incidencias solo se crean ([US-26], [US-27]) y no hay forma de cambiar su `estado`. La épica no define la ruta del cambio de estado ni el código HTTP de `ROL_NO_AUTORIZADO` y `TRANSICION_INVALIDA`; este change los fija.

## What Changes

- Nuevo `PATCH /api/incidencias/:id` con `{ estado }` y cabecera `X-Usuario-Id`: solo `OPERARIO` (409 `ROL_NO_AUTORIZADO` en otro caso); solo se permiten `ABIERTA` → `EN_REPARACION` y `EN_REPARACION` → `RESUELTA` (409 `TRANSICION_INVALIDA` en otro caso); al pasar a `RESUELTA` se guarda `resuelta_en = now`; responde 200 con la Incidencia.
- Funciones puras `validarCambioEstado` (rol antes que transición) en `apps/api/src/domain/incidencias.ts`.
- **Alcance: solo API** (CA1 a CA6, con CA3b y CA6b). El CA7 (UI, botón "Tomar" de "Cola del operario") queda aplazado hasta que [US-29] (issue #78, otra persona) esté en `main` y se hará en un change aparte (decisión de la persona en la puerta 2, opción A; ver `design.md`, `## CA7 (UI) aplazado hasta US-29`). Este change no toca `apps/web`.
- **Este change NO cierra el issue #79**: la PR debe usar `Refs #79` (no `Closes #79`) hasta que se haga el CA7.
- Fuera de alcance: R11 (al resolver, el vehículo vuelve a `DISPONIBLE` y la batería a 100 %) es de [US-31]; este change solo toca `incidencia.estado` y `incidencia.resuelta_en`.
- Capacidad afectada: `reporte-incidencias` (requisitos añadidos con `modify-spec`; sin cambios de esquema ni de datos semilla). Se añade ahí y no en una capacidad nueva para no chocar con el nombre que elija [US-29] al archivarse en paralelo.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `reporte-incidencias`: se añaden los requisitos "Una incidencia avanza por su ciclo de vida (R9)", "No se permiten saltos ni vuelta atrás (R9)" y "Solo el operario cambia el estado (R8)"; los existentes no cambian de texto.

## Impact

`apps/api/src/routes/incidencias.ts` (ruta nueva en el mismo router), `apps/api/src/domain/incidencias.ts` (`validarCambioEstado`), nada en `apps/web` (el CA7 queda para un change posterior). Sin columnas nuevas ni datos semilla nuevos. Tests existentes afectados: ninguno (ver `design.md`).
