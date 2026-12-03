VEREDICTO: TESTS OK
Historia: US-15 · Spec: openspec/changes/us-15-catalogo-fuera-de-estacion/specs/busqueda-vehiculos/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

Comprobaciones realizadas:
- Emparejamiento: CA1 a CA5 tienen cada uno un test con su id en el nombre (apps/api/test/cr1-us-15.test.ts).
- Sin código: `npx vitest run apps/api/test/cr1-us-15.test.ts` da 5 de 5 fallidos. CA1 (19 en vez de 20), CA2 (79 en vez de 1), CA4 (200 en vez de 422) y CA5 (19 en vez de 20) fallan por lo esperado. CA3 falla en su control (línea 56: `GET ?tipo=PATINETE` devuelve 19, no 20); la parte principal (P-017 ausente con `soloDisponibles=true`) ya se cumple, como indica el design.
- Datos: la semilla (apps/api/src/seed.ts) cuadra con la spec y el design: P-015 batería 44 en ST-06, P-017 batería 20 en ST-06, P-018 batería 19 en ST-07 (única plaza de ST-07), Z-01 LIBRE, 80 vehículos en total.
- Nombres de requisito de los MODIFIED: coinciden con los de openspec/specs/busqueda-vehiculos/spec.md. `openspec validate` pasa (solo avisos de estilo RFC 2119 y longitud, no bloquean).
- Alcance: git diff --name-only main...HEAD vacío; cambios sin seguimiento solo en apps/api/test/, openspec/ y docs/trabajo/ (más los ficheros anteriores al ciclo permitidos por la petición). Sin cambios en package.json ni instalación de paquetes.
- Sin UI en esta historia: no aplican afterEach(cleanup) ni fetch mockeado.
- Nota no bloqueante: la spec (requisito «Filtros por tipo…») menciona la validación de `bateriaMin`, que también aparece en el requisito «Filtro de batería mínima» no modificado. No afecta a los tests de US-15.
