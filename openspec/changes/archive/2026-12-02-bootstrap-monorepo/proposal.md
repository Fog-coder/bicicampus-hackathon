# Proposal

## Why

Los agentes del ciclo (`test-creator`, `code-writer`) necesitan un proyecto donde escribir y ejecutar tests. Sin él, los tests fallan porque no hay proyecto, no porque falte el código, y cada historia de E1 acabaría inventando la arquitectura por su cuenta. La base técnica no sale de ninguna historia, así que se decide aquí una vez, con aprobación humana, antes de lanzar `/ciclo E1`.

## What Changes

- Monorepo con npm workspaces (`apps/api`, `apps/web`) y los scripts raíz que espera el CI: `dev`, `test`, `build` y `seed`.
- `tsconfig.base.json` estricto, compartido por los dos workspaces.
- `apps/api`:
  - Express 5 con `createApp(db)`, que se puede probar con Supertest sin abrir el puerto 3001;
  - SQLite (`better-sqlite3`), con `openDb()` y un `schema.sql` vacío;
  - `BusinessError` y un middleware que la convierte en `{ code, message }` con 409 o 422;
  - `zod` ya instalado, para que los agentes no tengan que añadir dependencias;
  - `GET /api/health`;
  - `seed` vacío.
- `apps/web`: React + Vite con el proxy `/api` → 3001, una página con el título y el selector de usuario de demo vacío, y un test de humo.
- Fuera de alcance: tablas, endpoints de negocio y datos semilla. Llegan con las historias de E1.

## Capabilities

### New Capabilities
- `api-base`: el contrato común de la API, que todas las historias heredan. Son el endpoint de salud y la forma de responder a los errores de negocio (`409`/`422` con `{ code, message }`).

### Modified Capabilities
(ninguna)

## Impact

- Ficheros nuevos: `package.json`, `package-lock.json`, `tsconfig.base.json`, `apps/api/**` y `apps/web/**`.
- Dependencias:
  - API: `express`, `better-sqlite3` y `zod`.
  - Web: `react` y `react-dom`.
  - Desarrollo: `typescript`, `tsx`, `vitest`, `supertest`, `vite`, `@vitejs/plugin-react`, `jsdom` y `@testing-library/react`.
- CI: deja de terminar en "no hay proyecto" y pasa a ejecutar de verdad `npm ci`, `npm run build` y `npm test`.
- Agentes: la skill `implement-api` y los agentes `test-creator` y `code-writer` cuentan con `createApp(db)`, `openDb(':memory:')`, `BusinessError` y `apps/api/src/domain/`.
