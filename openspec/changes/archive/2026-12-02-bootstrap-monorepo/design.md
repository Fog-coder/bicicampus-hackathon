# Design

## Context

El stack está fijado en `.claude/hints/stack-y-estandares.md` y el motivo del cambio está en proposal.md. El scaffolding ya existe en la rama `chore/scaffolding`, sin commit: compila y pasa 3 tests en local. Este change lo deja trazado y cierra dos huecos que bloquearían a los agentes.

## Goals / Non-Goals

**Goals:**
- Que cada historia de E1 tenga desde el primer test dónde escribir y cómo probarlo, igual en todas las historias.
- Que la API se pueda probar en memoria, sin puerto y sin el fichero `.db` real.

**Non-Goals:**
- Migraciones, ORM, logging, autenticación y `packages/shared`. Cuando haga falta, irán en su propio change.

## Decisions

- **`createApp(db)` sin `listen`.** `server.ts` abre la base y escucha en 3001; los tests importan `createApp(openDb(':memory:'))` con Supertest. La base se inyecta como parámetro para que las rutas la reciban y ninguna la abra por su cuenta. *Alternativa descartada:* un singleton global de la base. Es más corto, pero los tests compartirían estado y el fichero real.
- **`openDb(file = data/bicicampus.db)`**, que reaplica `schema.sql` en cada arranque y activa `foreign_keys`. *Alternativa descartada:* un sistema de migraciones. Sobra en un proyecto de 3 días, porque basta con `CREATE TABLE IF NOT EXISTS`.
- **`BusinessError(status: 409|422, code, message)` con un único middleware** que la convierte en `{ code, message }`. Así el contrato de `api-base` vive en un solo sitio, y el dominio lanza la excepción sin conocer Express.
- **`zod` instalado ya, aunque esta base no lo use.** La skill `implement-api` exige zod y prohíbe a code-writer añadir dependencias. Sin él, la primera historia con un endpoint quedaría bloqueada.
- **`apps/api/src/domain/` vacío, con un README.** Marca dónde van las funciones puras con `now: Date`.
- **Vitest también en la web, con jsdom.** Usar un solo runner simplifica `npm test` en el CI.

## Risks / Trade-offs

- [En local hay Node 24 y en el CI Node 22] → El CI de la PR es la comprobación real. `better-sqlite3` trae binarios para los dos.
- [El schema se reaplica sin migraciones] → Un cambio de columna en una tabla ya creada no se aplica solo. Mitigación: borrar `apps/api/data/bicicampus.db` y volver a ejecutar `npm run seed`. Es aceptable porque los datos son de demo.
- [La regla "no añadir dependencias" puede ser corta para la web (por ejemplo, un router)] → Si llega a hacer falta, se añade en un change aparte, con aprobación humana.

## Open Questions

- El código de error de validación de entrada (zod) cuando la épica no define ninguno. Por defecto será `VALIDATION_ERROR` con 422; si las épicas lo fijan, manda la épica. No cambia esta base.
