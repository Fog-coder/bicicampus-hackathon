# Stack y estándares

Fijado para todos los equipos, para que el jurado compare sistemas de agentes y no stacks.

| Capa | Tecnología |
|---|---|
| Runtime | Node.js **22 LTS** |
| Lenguaje | TypeScript (estricto) |
| API | Express 5 (o Fastify) · puerto **3001** · prefijo `/api` |
| BD | SQLite con `better-sqlite3` · fichero `apps/api/data/bicicampus.db` (git-ignored) · script `seed` |
| Web | React + Vite · puerto **5173** · proxy `/api` → 3001 |
| Tests | **Vitest** en API y web · Supertest para la API · Playwright opcional |
| Monorepo | npm workspaces: `apps/api`, `apps/web` y, opcionalmente, `packages/shared` (tipos) |

## Scaffolding sugerido (desde la raíz)

```bash
npm init -y                                    # luego añadid "workspaces": ["apps/*", "packages/*"]
npm create vite@latest apps/web -- --template react-ts
mkdir -p apps/api/src && cd apps/api && npm init -y
npm install express better-sqlite3 zod
npm install -D typescript tsx vitest supertest @types/express @types/supertest @types/better-sqlite3
```

Scripts que el CI espera en el `package.json` raíz:

```json
"scripts": {
  "dev":  "npm run dev --workspaces --if-present",
  "test": "npm run test --workspaces --if-present",
  "build": "npm run build --workspaces --if-present",
  "seed": "npm run seed -w apps/api"
}
```

## Estándares mínimos (que vuestros agentes los cumplan)

- **Reglas de negocio en funciones puras** (`apps/api/src/domain/…`) con el **reloj inyectable** (`now: Date` como parámetro). Sin eso no se pueden testear la caducidad de las reservas de 10 minutos, los excesos de 4 h ni las tarifas por tiempo.
- Validación de entrada con `zod` en cada endpoint.
- Errores de negocio con HTTP `409` o `422` y el cuerpo `{ code, message }`, usando **los códigos que vienen en las épicas**.
- Un test por criterio de aceptación, con el id de la historia en el nombre del test: `it('[US-12] CA2 rechaza desbloquear un patinete con batería < 20 %', …)`.
- Sin secretos ni `.env` en el repo. Sin dependencias que no uséis.

## CI

`.github/workflows/ci.yml` ejecuta `npm ci`, `npm run build` y `npm test` en cada push y PR a `main`. Mientras no exista `package.json`, termina en verde con un aviso.
