# Tasks

Ya hechas en la rama `chore/scaffolding`, sin commit: se comprobaron con `npm run build` y `npm test` (3 tests en verde).

## 1. Monorepo

- [x] 1.1 `package.json` raíz con workspaces `apps/*` y los scripts `dev`, `test`, `build` y `seed` del hint. Se comprueba con `npm run build` desde la raíz.
- [x] 1.2 `tsconfig.base.json` estricto (`strict`, `noUncheckedIndexedAccess`), extendido por `apps/api` y `apps/web`. Se comprueba con `tsc` sin errores en los dos.
- [x] 1.3 `.gitignore` excluye `node_modules`, `dist` y `*.db`. Se comprueba con `git status`: no aparece ni `dist/` ni `bicicampus.db`.

## 2. API base (`apps/api`)

- [x] 2.1 `openDb(file)` con `schema.sql` vacío, `foreign_keys = ON` y soporte de `':memory:'`. Se comprueba con `npm run dev -w apps/api`: arranca y crea `data/bicicampus.db`.
- [x] 2.2 `BusinessError` y el middleware de errores. Se comprueba con el test "BusinessError se convierte en { code, message }" (409).
- [x] 2.3 `GET /api/health` → 200 `{ status: "ok" }`. Se comprueba con el test de salud en `app.test.ts`.
- [x] 2.4 Instalar zod: `npm install zod -w apps/api`. Se comprueba con que `zod` aparece en `apps/api/package.json` y `npm ci` termina bien.
- [x] 2.5 Pasar la base a `createApp(db)` y hacer que `server.ts` le pase `openDb()`. Los tests usan `createApp(openDb(':memory:'))`. Se comprueba con que `app.test.ts` pasa y no crea ni modifica `data/bicicampus.db`.
- [x] 2.6 Añadir los tests que faltan de la spec `api-base`: un `BusinessError` 422 responde 422 con `{ code, message }`, y una ruta fuera de `/api` responde 404. Se comprueba con `npx vitest run src/app.test.ts` en verde.

## 3. Web base (`apps/web`)

- [x] 3.1 Vite react-ts con el proxy `/api` → `http://localhost:3001` en el puerto 5173. Se comprueba con `npm run build -w apps/web`.
- [x] 3.2 Página con el título "BiciCampus" y el selector "Usuario de demo" vacío, con su test de humo. Se comprueba con `npm test -w apps/web`.

## 4. Integración y evidencia

- [ ] 4.1 Desde la raíz, `npm ci`, `npm run build` y `npm test` en verde, igual que el CI.
- [x] 4.2 Añadir una línea a `docs/evidencias/sistema-agentes.md` ("Qué no automatizamos"): la base técnica se hizo como change de OpenSpec con aprobación humana, sin los agentes del ciclo, porque no sale de ninguna historia. Se comprueba con que la línea está en el fichero.

## Workflow follow-up

- Commit en `chore/scaffolding`, PR a `main` y fusión con el CI en verde.
- Después de fusionar, ejecutar `/openspec-archive-change bootstrap-monorepo` para que `api-base` pase a `openspec/specs/`.
