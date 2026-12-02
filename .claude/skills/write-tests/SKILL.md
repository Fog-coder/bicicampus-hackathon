---
name: write-tests
description: Receta para convertir los escenarios Gherkin (criterios de aceptación CA) de una spec OpenSpec aprobada en tests Vitest, un test por criterio. Úsalo al escribir o corregir los tests de una historia, o al revisar si un test refleja su criterio. No define nombres ni comportamiento: eso lo dice la spec.
---

# Escribir tests desde los criterios de la spec

La spec aprobada es la única fuente de verdad. Cada escenario `#### Scenario:` es un criterio. Su id es el que lleva literalmente en el título (`[US-<n>] CA<m> …`), nunca un número por orden de aparición: en un delta `MODIFIED` el orden cambia. Cada `CA<m>` produce exactamente un `it`.

## Fichero

- Ruta API: `apps/api/test/<épica>-us-<n>.test.ts` (ejemplo: `e2-us-7.test.ts`), uno por historia.
- Ruta UI: `apps/web/src/test/<épica>-us-<n>.test.tsx` (ver «Tests de UI»). Prohibido escribir fuera de esas dos carpetas.
- Un `describe('[US-<n>] <título de la historia>')` y dentro un `it('[US-<n>] CA<m> <texto>')` por criterio.
- Modo corrección: edita solo los `CA<m>` afectados y conserva los demás.
- Modo CR (la spec es un delta): `ADDED` → `it` nuevo; `MODIFIED` → reescribe el `it` del mismo `CA<m>`; `REMOVED` → borra el `it` y repórtalo como obsoleto. Un test existente que contradice un escenario del delta también es obsoleto.

## Nombres

Usa literalmente los de la spec y del `design.md` (sección `Interfaz y datos de prueba`): endpoints, funciones, campos, ids de datos y códigos de error. Falta un nombre, un dato concreto o un `THEN` verificable → para y devuelve `BLOQUEADO: CA<m> <qué falta>`. Si hay un solo `BLOQUEADO`, no escribas ningún fichero.

## De escenario a test

| Gherkin | Test |
|---|---|
| `GIVEN` | preparación (datos concretos de la spec) |
| `WHEN` | una sola acción |
| `THEN` | `expect` sobre el valor exacto, uno o más por cada `THEN`/`AND` |

Pon un comentario de una línea (`// GIVEN`, `// WHEN`, `// THEN`) en cada bloque.

## Nivel del test

- El criterio describe una petición HTTP o un código de error → Supertest contra la API; comprueba el estado HTTP y `{ code, message }` con el `code` tal cual está en la spec.
- El criterio describe una regla de negocio (tiempo, importes, estados) → función pura de `apps/api/src/domain/`.

## Reloj e importes

- Función pura: pasa `now: Date` fijo como parámetro.
- API: monta la app con la base en memoria, los datos semilla y un reloj fijo. Es el único arranque permitido:

```ts
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

const db = openDb(':memory:');
seed(db); // "estado semilla" de las épicas
const app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00')); // martes 1-dic, 09:10 en Madrid
```

- Escribe la hora con su desfase de Madrid (`+01:00` en invierno), nunca en UTC sin desfase.
- Importes en céntimos enteros.

## Tests de UI (`apps/web/src/test/`)

Para criterios de vista (lo que el usuario ve y hace). Entorno `jsdom` de `apps/web/vite.config.ts`: se ejecutan con `npx vitest run --root apps/web src/test/<fichero>` (desde la raíz sin `--root` fallan con `document is not defined`). Lo que se renderiza, los textos y el JSON salen del `design.md`.

- Usa `render`, `screen`, `fireEvent` y `cleanup` de `@testing-library/react`. `userEvent` solo si ya está instalado; no instales paquetes.
- **Obligatorio `afterEach(cleanup)`**: `vite.config.ts` no tiene `globals: true`, así que RTL no limpia el DOM entre `it` y los `getBy*` verían elementos de tests anteriores.
- Mockea `globalThis.fetch` con `vi.spyOn(globalThis, 'fetch')` y restáuralo en `afterEach` (`vi.restoreAllMocks()`). Devuelve exactamente los contratos JSON del `design.md` / specs de API (estado HTTP y cuerpo, incluido `{ code, message }` en 409/422). Sin servidores reales.
- Consulta por accesibilidad: `getByRole`, `getByLabelText`, `findByText`. Nunca por clases CSS ni `data-testid` inventados.
- Importes: comprueba el texto con coma decimal (`250` → `2,50 €`).
- Mismo trazado: `describe('[US-<n>] …')`, un único `it('[US-<n>] CA<m> …')` por criterio y comentarios `// GIVEN`, `// WHEN`, `// THEN`.

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { App } from '../App';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('[US-9] Ver estaciones', () => {
  it('[US-9] CA1 lista las estaciones con sus docks libres', async () => {
    // GIVEN
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([{ id: 'ST-01', nombre: 'Vera', docksLibres: 4 }]), { status: 200 }),
    );
    // WHEN
    render(<App />);
    // THEN
    expect(await screen.findByText('Vera')).toBeTruthy();
  });
});
```

## Hecho cuando

- Cada `CA<m>` de la spec tiene un único `it` con su id en el nombre.
- Cada `THEN` tiene un `expect` sobre un valor concreto.
- Todo `it` ejecuta código real del proyecto, sin `skip`, `todo` ni mocks que lo hagan pasar sin implementación (en UI solo se mockea `fetch`).
- Los ficheros nuevos están solo en `apps/api/test/` o `apps/web/src/test/`.
