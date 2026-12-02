---
name: implement-api
description: Patrones de código del proyecto para implementar una historia contra tests ya escritos. Úsala siempre antes de escribir código en apps/api.
---

# Implementar la API

## 1. Dónde va cada cosa

- `apps/api/src/domain/<tema>.ts`: funciones puras.
- `apps/api/src/routes/<tema>.ts`: Express + zod.
- `apps/api/src/db/`: consultas `better-sqlite3`.

## 2. Regla de negocio pura

Sin I/O y sin `new Date()` dentro: el reloj entra por parámetro.

```ts
export function puedeReservar(bici: Bici, usuario: Usuario, now: Date): Resultado {
  if (bici.estado !== 'libre') return { ok: false, code: 'BIKE_NOT_AVAILABLE', message: 'Bici no disponible' };
  return { ok: true };
}
```

## 3. Error de negocio

Tipo `{ code, message }`; la ruta responde 409 o 422 con el `code` EXACTO de la spec.

```ts
type ErrorNegocio = { code: string; message: string };
if (!r.ok) return res.status(409).json({ code: r.code, message: r.message });
```

## 4. Endpoint

```ts
```ts
import { Router } from 'express';
import type Database from 'better-sqlite3';
import type { Reloj } from '../app.js';

export function reservasRouter(db: Database.Database, now: Reloj) {
  const router = Router();
  const schema = z.object({ biciId: z.number().int() });
  router.post('/reservas', (req, res) => {
    const p = schema.safeParse(req.body);
    if (!p.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: p.error.message });
    const r = puedeReservar(getBici(db, p.data.biciId), usuario, now());
    // ...responder según r
  });
  return router;
}
```

- Móntalo en `createApp` (`apps/api/src/app.ts`) con `app.use('/api', reservasRouter(db, now))`, antes de `errorHandler`.
- La hora sale SIEMPRE de `now()`, nunca de `new Date()`: así los tests fijan el reloj.
- Si la spec da otro código de validación, usa ese.

## 4b. Tablas y datos semilla

- Tablas en `apps/api/src/schema.sql` con `CREATE TABLE IF NOT EXISTS`.
- Datos semilla dentro de `seed(db)` en `apps/api/src/seed.ts`, con `INSERT OR IGNORE`: los tests la llaman sobre una base en memoria.

## 5. SQL

Siempre con parámetros; nunca interpolar. Si escribe en varias tablas, `db.transaction`.

```ts
const bici = db.prepare('SELECT * FROM bicis WHERE id = ?').get(id);
const reservar = db.transaction((b: number, u: number) => { /* varios INSERT/UPDATE */ });
```

## 6. Importes y horas

Importes en céntimos enteros (`number`), p. ej. `250` = 2,50 €. Horas en Europe/Madrid.

## 7. Cómo iterar

1. `npx vitest run <test>`.
2. Lee el primer fallo y arregla lo mínimo.
3. Repite hasta 5 veces como máximo. Si sigue fallando, PARA y devuelve el error.

## 8. Prohibido

- Tocar tests o specs.
- `any`.
- Dependencias nuevas.
- Código que ningún test pide.
