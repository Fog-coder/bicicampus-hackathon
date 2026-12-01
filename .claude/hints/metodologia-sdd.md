# Metodología: ciclo de vida agéntico + SDD

**El producto que entreguéis no puede contener IA.** El sistema de agentes es *vuestra herramienta para construir*, no una funcionalidad de BiciCampus.

## Fases que vuestro sistema debe agentizar

| # | Fase | Entrada | Salida mínima esperada |
|---|---|---|---|
| 1 | **Requisitos** | Épicas de la wiki (E1–E5, CR1, CR2), descargadas con `WebFetch` | Historias de usuario como issues (`historia`), con criterios de aceptación Gherkin y enlazadas a su épica |
| 2 | **Planificación** | Historias | Prioridad, estimación, dependencias y reparto (labels, milestone o Project) |
| 3 | **Implementación** | Historia + spec OpenSpec | Un *change* OpenSpec por historia o grupo de historias, y código |
| 4 | **Calidad y seguridad** | Código + spec + criterios de aceptación | Tests que trazan a los criterios, `npm test` en verde e informe de seguridad (dependencias, validación de entradas, secretos) |
| 5 | **Entrega** | Todo lo anterior | Docs, notas de versión y `docs/evidencias/` |

Podéis añadir fases (estimación, diseño o arquitectura, revisión), pero **cerrar el ciclo completo de al menos una épica** vale más que tener muchas fases a medias.

## SDD con OpenSpec

- La **spec** (`openspec/specs/…`) es la fuente de verdad del comportamiento esperado.
- Flujo típico:
  ```
  /opsx:explore   (opcional) pensar el cambio
  /opsx:propose   crea proposal + specs + design + tasks
  /opsx:apply     implementa a partir de los artefactos
  /opsx:archive   cierra el change y consolida las specs
  ```
  (Los nombres exactos dependen de la versión que instale `openspec init`; mirad `.claude/commands/opsx/` o `.claude/skills/openspec-*`).
- Si la implementación se desvía, revisad spec y código: corregid la intención en la spec y **después** alinead el código.
- Cuando llegue un cambio de requisitos (CR1, CR2), abrid un **change nuevo** que modifique las specs existentes. No parcheéis el código directamente.

## Patrones que funcionaron en ediciones anteriores

- **Orquestador + especialistas** con contratos de entrada y salida explícitos. Los agentes se pasan **rutas de fichero**, no el contenido.
- **Puertas humanas** (*human gates*) en los puntos críticos: aprobar historias, aprobar la spec, aceptar el veredicto de QA. Que el agente **no se apruebe a sí mismo**.
- **Revisor independiente**: quien escribe el código no lo valida.
- **Memoria compartida versionada** (`.claude/memory/` o `docs/decisiones.md`): decisiones, glosario y lecciones.
- **Trazabilidad**: épica → historia → criterio de aceptación → spec → test → commit.

## Dos momentos de feedback

- **Revisión de stakeholders (día 2, 18:45):** no elimina a nadie. Salid con un "qué mantener, qué cambiar y qué enseñar sí o sí".
- **Pitch final (día 3):** decide el ganador.
