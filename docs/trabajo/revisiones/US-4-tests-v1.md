VEREDICTO: TESTS OK
Historia: US-4 · Spec: openspec/changes/us-4-bateria-baja/specs/busqueda-vehiculos/spec.md · Vuelta: 1

## Hallazgos

Sin hallazgos.

## Verificación

- Emparejamiento CA1-CA3 con tests: `apps/api/test/e1-us-4.test.ts` tiene un `it` por criterio, con el id en el nombre (`[US-4] CA1`, `CA2`, `CA3`). Títulos idénticos a la spec.
- Datos de partida: revisados contra `apps/api/src/seed.ts`. P-018 (bateria 19, ST-07), P-015/P-016/P-017 en ST-06 (P-017 bateria 20), P-020 (bateria 5), 20 patinetes en total. Coinciden con la spec y el design.
- Fallo sin código: `npx vitest run apps/api/test/e1-us-4.test.ts` da 3 de 3 fallidos. Cada uno falla por contenido, no por ruta ni 200: CA1 y CA3 por falta de `reservable` y `marca`; CA2 por falta de esos campos en P-017. CA3 sí pasa su primera aserción (20 patinetes) y falla en la segunda, como debe.
- Reflejo de la spec: los `toMatchObject` comprueban `reservable` (boolean) y `marca` (`'batería baja'` / `null`) con los valores de la spec. Los límites 19 y 20 están cubiertos (CA1 y CA2), y el 5 (CA3) muestra que la marca no filtra.
- Compatibilidad con US-3: `npx vitest run apps/api/test/e1-us-3.test.ts` da 9 de 9 en verde con el código actual. Sus aserciones de forma usan `toMatchObject`, así que los campos extra no las rompen. Los `toEqual([])` son sobre listas vacías y no se ven afectados.
- Alcance: `git diff --name-only origin/e1-estaciones-flota...HEAD` vacío (tras `git fetch origin e1-estaciones-flota`). `git status --porcelain` solo muestra ficheros sin seguimiento en `apps/api/test/` y `openspec/changes/us-4-bateria-baja/`, dentro del alcance permitido.

## Observaciones (no bloqueantes)

- El requisito MODIFIED «Listar vehículos» dice «Cada elemento DEBE tener ... reservable y marca», mientras que el ADDED dice «Cada patinete». La spec deja los valores de bicis en el design (`reservable = true`, `marca = null`) y no tiene escenario para ellos, así que no hay contradicción ni test que falte. Si el equipo quiere que las bicis lleven los campos, convendría un escenario en una vuelta futura.
- Los escenarios de US-4 solo comprueban `reservable` y `marca` en los vehículos indicados. El resto de patinetes de la respuesta no se verifica en esos tests, lo que la spec no exige.
