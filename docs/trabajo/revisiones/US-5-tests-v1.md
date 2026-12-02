VEREDICTO: TESTS OK
Historia: US-5 (#38) · Spec: openspec/changes/us-5-pantalla-estaciones-vehiculos/specs/pantalla-estaciones/spec.md · Vuelta: 1
## Hallazgos
Ninguno.

Notas no bloqueantes (no afectan al veredicto):
- design.md, tabla de interacciones, menciona `@testing-library/user-event`, pero ese paquete no está instalado (apps/web/package.json solo tiene @testing-library/dom, @testing-library/react y jsdom). El test usa `fireEvent`, que es lo correcto dada la regla de no instalar paquetes. Conviene corregir el design en la siguiente pasada.
- El requisito "Vehículos" (título `<h2>`) de la spec no tiene escenario que lo compruebe; CA5 a CA9 comprueban la lista pero no el título.

## Comprobaciones realizadas
- Emparejamiento CA1 a CA10 con los tests `[US-5] CAn` de apps/web/src/test/e1-us-5.test.tsx: uno a uno, id en el nombre.
- Sin código: `npx vitest run --root apps/web src/test/e1-us-5.test.tsx` da 10 fallidos de 10. Los fallos son por ausencia de la lista "Estaciones", del `role="alert"` y de los controles (App.tsx sigue con el esqueleto de `<main>` y el selector de usuario), no por errores de sintaxis ni de import.
- Datos de partida y URLs: el mock de fetch coincide con las tablas de design.md (8 estaciones, ST-T1/ST-T2, ficha ST-08, filtro de vehículos por orden tipo, estacionId, soloDisponibles, bateriaMin). Los conteos esperados (17, 6, 3, 20, 8, 9 opciones) salen del mock.
- Mock de URL no prevista lanza error. `afterEach(cleanup)` y `vi.restoreAllMocks()` presentes.
- Consultas por rol, label y texto; el único `getByTestId` es `semaforo-indicador`, que la spec define explícitamente.
- CA10 cubre los dos casos (rechazo y `ok: false`) y el control con semilla.
- Alcance: `git status --porcelain` solo muestra cambios en docs/trabajo/, apps/web/src/test/ y openspec/changes/. `git diff --name-only develop...HEAD` vacío. package.json sin cambios.
- No hay conflictos con .claude/memory/decisiones.md (tests antes del código, sin migraciones, reloj inyectado no aplica a UI).
