Closes #46

## Historia

[US-9] Devolver el vehículo (épica E2, R7–R10). Change: `openspec/changes/us-9-devolver-vehiculo/`.

Spec: `openspec/changes/us-9-devolver-vehiculo/specs/devolucion-vehiculo/spec.md`

## Tests

| Criterio | Test |
|---|---|
| CA1 devolución correcta | `apps/api/test/e2-us-9.test.ts` · `[US-9] CA1` |
| CA2 minutos redondeados hacia arriba | `[US-9] CA2` |
| CA2b redondeo en la función pura | `[US-9] CA2b` |
| CA3 otro usuario no puede devolver | `[US-9] CA3` |
| CA4 estación en obras | `[US-9] CA4` |
| CA5 estación inexistente | `[US-9] CA5` |
| CA6 estación sin docks libres | `[US-9] CA6` |
| CA6b límite del dock libre en la función pura | `[US-9] CA6b` |
| CA7 R7 antes que R8 | `[US-9] CA7` |
| CA8 devolver después del cierre | `[US-9] CA8` |
| CA9 al devolver, el usuario queda libre | `[US-9] CA9` |
| CA10 sin estacionId | `[US-9] CA10` |

## Revisión

- Tests (`docs/trabajo/revisiones/US-9-tests-v1.md`): TESTS OK.
- Código (`docs/trabajo/revisiones/US-9-code-v1.md`): APPROVED, sin hallazgos.
- Nota para el DEV: un préstamo que no está `EN_CURSO` responde 404 `NOT_FOUND`, por convención de US-6/US-7. La spec no fija ese caso.

## Verificación

- `npm test`: API 83/83, web 11/11.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
