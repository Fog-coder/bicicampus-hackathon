Closes #75

## Spec
`openspec/changes/us-26-reportar-incidencia/specs/reporte-incidencias/spec.md` (change archivado en esta rama)

## Criterios → tests (`apps/api/test/e4-us-26.test.ts`)
| CA | Test |
|---|---|
| CA1 | incidencia leve registrada (tipo y gravedad) |
| CA2 | incidencia grave registrada (tipo y gravedad) |
| CA3 | descripción demasiado corta |
| CA4 | límites de longitud de la descripción |
| CA5 | descripción ausente |
| CA6 | batería en una bici |
| CA7 | batería en un patinete |
| CA8 | incidencia duplicada del mismo usuario |
| CA9 | la duplicada deja de contar cuando la suya está resuelta |
| CA10 | la regla de duplicada es por usuario |
| CA11 | sexta incidencia del día |
| CA12 | quinta incidencia del día permitida |
| CA13 | el límite se cuenta por día natural en Madrid |
| CA14 | el límite es por usuario |
| CA15 | tipo fuera del catálogo |

Pruebas unitarias de las funciones puras de `domain/incidencias.ts` incluidas en el mismo fichero.

## Revisión
- Tests (vuelta 1): `docs/trabajo/revisiones/US-26-tests-v1.md` → TESTS OK
- Código (vuelta 1): `docs/trabajo/revisiones/US-26-code-v1.md` → APPROVED, sin hallazgos

## Verificación local
- `npm test`: API 15 ficheros / 138 tests en verde; web 3 ficheros / 19 tests en verde.
- `npm run build`: tsc API y vite web sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
