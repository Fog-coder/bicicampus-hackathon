VEREDICTO: TESTS OK
Historia: US-3 · Spec: openspec/changes/us-3-buscar-vehiculos/specs/busqueda-vehiculos/spec.md · Vuelta: 2

## Hallazgos
Ninguno.

## Comprobaciones
- Emparejamiento CA1-CA9 con apps/api/test/e1-us-3.test.ts: CA1 (línea 30), CA2 (39), CA3 (52), CA4 (60), CA5 (70), CA6 (79), CA7 (89), CA8 (98), CA9 (118). Cada id va en el nombre del test y los valores coinciden con la spec.
- CA8 discrimina: el test inserta `B-901` (BICI, DISPONIBLE, bateria NULL) en ST-09 sobre una BD propia (líneas 99-104). Las columnas del INSERT coinciden con `schema` y con `seed.ts`. Un código que ignore `activa` devolvería B-901 en `?estacionId=ST-09` (falla `toEqual([])`) y 81 vehículos sin filtros (falla `toHaveLength(80)` y el `not.toContain('B-901')`). Control con ST-08 = 7 presente.
- CA9 y CA1 comprueban la forma con `forma()` (líneas 10-18): `id`, `tipo`, `estacionId` (String), `estado` (String), `bateria` (`null` en bicis, Number en patinetes) vía toMatchObject, sin exigir campos extra. Con toMatchObject sobre arrays se comprueba también la longitud y el orden.
- Sin código: `npx vitest run apps/api/test/e1-us-3.test.ts` → 9/9 fallan con `expected 404 to be 200` en la primera aserción de cada test (ruta `/api/vehiculos` inexistente). Fallo en fase roja correcto.
- Fallo por contenido (no verificado con stub): no he podido comprobarlo. Un stub necesitaría montar un router en `app.ts` o un alias de módulo, es decir, escribir fuera de `docs/trabajo/revisiones/`. No lo he hecho. Por lectura: si el endpoint devolviera 200 con `[]`, fallarían CA1 (`toHaveLength(20)`), CA2, CA4, CA5, CA6, CA7 y CA9; CA3 y CA8 (control) sí pasarían con `[]`, pero CA8 falla en su `control.body` (7) y CA3 solo prueba `[]`, que es lo que la spec pide para BICI con bateriaMin.
- Alcance: `git diff --name-only origin/e1-estaciones-flota...HEAD` no devuelve nada (sin ficheros fuera de los directorios permitidos). `git status --porcelain` solo muestra `apps/api/test/e1-us-3.test.ts`, `docs/trabajo/revisiones/US-3-tests-v1.md` y `openspec/changes/us-3-buscar-vehiculos/`, todos dentro de los directorios permitidos.
- Spec y design aprobados por una persona tras el hallazgo de CA8 (líneas 9-13 de la spec y fila CA8 del design coinciden con el test).

## Notas
- Decisión del equipo respetada: toMatchObject para ids, orden y campos, sin exigir campos extra.
- Sin revisar: el contenido de `docs/epicas/E1.md` y los requisitos no funcionales de E0 (modo tests).
