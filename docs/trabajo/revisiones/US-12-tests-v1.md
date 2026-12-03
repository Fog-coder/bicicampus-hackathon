VEREDICTO: TESTS DO NOT MATCH SPEC
Historia: US-12 · Spec: openspec/changes/us-12-crear-zonas/specs/zonas/spec.md · Vuelta: 1
## Hallazgos
- Alcance · `.claude/launch.json` (`git status --porcelain`: `??`) · fichero fuera de `apps/api/test/`, `apps/web/src/test/`, `openspec/` y `docs/trabajo/`; es config local de `npm run dev` (puerto 5173), no tiene relación con US-12 y no aparece en ningún otro documento → sacarlo del árbol del cambio (borrar o dejar fuera del cambio); el test-creator solo escribe tests
