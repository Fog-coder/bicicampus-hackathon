# Evidencias para el jurado

Rellenad estos ficheros (vuestro agente de entrega puede hacerlo). Ver `.claude/hints/como-se-evalua.md`.

- [ ] `sistema-agentes.md`: mapa de agentes, modelo de cada uno, entradas y salidas, puertas humanas
- [ ] `trazabilidad.md`: un ejemplo completo épica → historia → criterio de aceptación → spec → test → commit
- [ ] `cambios-requisitos.md`: CR1 y CR2, cómo entraron y cuánto costaron
- [ ] `coste.md`: `node .claude/hooks/budget.js report` de cada miembro y una reflexión
- [ ] `lecciones.md`: qué cambiaríais

## Plantilla `sistema-agentes.md`

```markdown
## Mapa
(diagrama mermaid o imagen)

| Agente | Fase | Modelo | Entrada | Salida | Herramientas | Puerta humana |
|---|---|---|---|---|---|---|
| orquestador | — | sonnet | épica (`docs/epicas/E2.md`) | plan de ejecución | Task, WebFetch, gh issue | aprobar plan |
| analista | Requisitos | sonnet | épica (`docs/epicas/E2.md`) | issues US + Gherkin | Read, gh issue create | aprobar US |
| ... | | | | | | |

## Por qué este diseño
## Qué no automatizamos (y por qué)
```
