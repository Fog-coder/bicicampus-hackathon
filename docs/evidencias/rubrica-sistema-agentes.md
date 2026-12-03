# Autoevaluación del sistema de agentes frente a la rúbrica

El sistema de agentes pesa el **60 %** de la nota (`.claude/hints/como-se-evalua.md`). Este informe recorre los cinco criterios de ese bloque (A–E) y, para cada uno, dice qué cumple el sistema, dónde está la prueba en el repo y qué le falta. Es una autoevaluación: la nota la pone el jurado.

Cifras tomadas de `origin/main` el 2026-12-03 (recalcular tras congelar el código, 17:30; ver el bloque final).

## Resumen

| Criterio | Peso | Autoevaluación (1–5) | Lo más sólido | Lo más débil |
|---|---|---|---|---|
| A · Diseño del sistema | 20 % | 4 | Roles, contratos por fichero y orquestación con `/ciclo` | Falta el mapa de responsables por agente (criterio G) |
| B · SDD real | 15 % | 4–5 | Un change OpenSpec por historia, archivados, con ids `[US-n] CAx` hasta el test | La trazabilidad completa solo está documentada con un ejemplo detallado |
| C · Guardarraíles y calidad | 10 % | 3–4 | 3 puertas humanas, revisor independiente y tests revisados antes del código | Los guardarraíles son sobre todo de prompt y permisos; no hay hook de alcance por agente |
| D · Adaptabilidad (CR1 y CR2) | 10 % | 3 | CR1 absorbido por el mismo `/ciclo` con `modify-spec` | CR2 está descargado pero **no se ha procesado** |
| E · Eficiencia | 5 % | 4 | Modelo por tarea, coste medido por historia, revisor bajado a Haiku | Cifras parciales: el contador se reinició y solo hay una máquina con datos completos |

## A · Diseño del sistema (20 %)

*Roles, contratos de entrada y salida, orquestación, memoria, elección de modelos.*

| Elemento del criterio | Qué hace el sistema | Prueba |
|---|---|---|
| Roles | 6 subagentes con una responsabilidad cada uno: story-creator, story-publisher, spec-creator, test-creator, code-writer y code-reviewer (este interviene dos veces: tests y código). | `.claude/agents/*.md` |
| Contratos de entrada y salida | Cada agente recibe **rutas de fichero** y deja otro fichero: `docs/epicas/<ID>.md` → `docs/trabajo/historias-<ID>.md` → issue → `openspec/changes/<change>/specs/…/spec.md` + `design.md` → tests → código → informe en `docs/trabajo/revisiones/`. | Tabla de agentes en `sistema-agentes.md` |
| Orquestación | `/ciclo <id>` encadena todos los pasos, decide a qué agente devolver el trabajo (siempre al primer eslabón roto: spec → tests → código) y sabe retomar issues ya publicados. | `.claude/commands/ciclo.md` |
| Memoria | `.claude/memory/` versionada y de solo añadir (`decisiones.md`, `glosario.md`, `lecciones.md`). Un solo escritor por historia (el orquestador) y los subagentes solo leen. | `sistema-agentes.md` → «Memoria compartida»; `.claude/memory/README.md` |
| Elección de modelos | `model:` en el frontmatter de cada agente: Sonnet en story-creator, spec-creator y test-creator (razonar); Haiku en story-publisher, code-writer y code-reviewer (mecánico o acotado). Opus no se usa. | Frontmatter de `.claude/agents/*.md`; `sistema-agentes.md` → «Modelo según la tarea» |
| Skills | 8 skills propias que fijan el formato y los patrones: `redact-gherkin`, `open-issue`, `create-spec`, `modify-spec`, `write-tests`, `implement-api`, `implement-web` y `open-pr`. | `.claude/skills/` |

Decisión de diseño que defender: los tests se escriben **y se revisan antes de que exista código**. Cuesta una invocación más del revisor por historia, pero evita el peor caso, tests y código equivocados de la misma forma con todo en verde.

**Qué falta:** `docs/evidencias/sistema-agentes.md` tiene el mapa, pero no dice qué persona diseñó cada agente (lo mira el criterio G). Hay que añadirlo.

## B · SDD real (15 %)

*Specs como fuente de verdad, changes OpenSpec y trazabilidad épica → test.*

| Elemento del criterio | Qué hace el sistema | Prueba |
|---|---|---|
| Specs como fuente de verdad | 14 capacidades en `openspec/specs/`. La regla del repo es que, si spec y código difieren, se corrige la spec y después el código. | `openspec/specs/`, `CLAUDE.md` |
| Changes OpenSpec | Un change por historia o grupo (22 archivados, incluido `bootstrap-monorepo`). El revisor lo archiva en la rama de la historia, así `openspec/specs/` se actualiza al fusionar la PR. | `openspec/changes/archive/` |
| Ids hasta el test | Cada criterio lleva el id `[US-n] CAx` en la historia, el issue, la spec y el test. 183 tests llevan ese id (191 tests en total entre API y web). | `git grep "US-1\] CA2"` |
| Trazabilidad completa | Ejemplo detallado épica E1 → issue #24 → spec `estaciones-disponibilidad` → test `e1-us-1.test.ts` → commit y PR #29, y su continuación hasta la pantalla (US-5, PR #39). | `docs/evidencias/trazabilidad.md` |
| Revisión por criterio | code-reviewer empareja cada `CA` con su test y comprueba que falla antes de existir el código. | 50 informes en `docs/trabajo/revisiones/` |

**Qué falta:** un solo ejemplo de trazabilidad documentado. Con los ids literales y `git grep` se puede reproducir para cualquier historia, pero conviene añadir un segundo ejemplo con un CR (por ejemplo US-13, que modifica US-9).

## C · Guardarraíles y calidad (10 %)

*Puertas humanas, hooks, revisión independiente, tests y seguridad.*

| Elemento del criterio | Qué hace el sistema | Prueba |
|---|---|---|
| Puertas humanas | Tres: aprobar historias, aprobar spec + `design.md` y fusionar la PR. Un agente no se aprueba a sí mismo. Si la spec tiene preguntas abiertas, se enseñan a la persona antes de pedir el APROBADO. | `ciclo.md`, pasos 1.2, 2.2 y «Siguiente historia» |
| Límite de vueltas | Máximo 2 vueltas por bucle; con una tercera revisión (`v3`) el ciclo para y pide ayuda a una persona. | `ciclo.md` |
| Revisión independiente | code-reviewer no escribe código ni specs. Quien escribe no valida. | `.claude/agents/code-reviewer.md` |
| Tests | 191 tests (API con Supertest y funciones puras; UI con Vitest y Testing Library), uno por criterio. CI con `npm ci`, `npm run build` y `npm test`. | `apps/api/test/`, `apps/web/src/test/`, `.github/workflows/ci.yml` |
| Permisos | `settings.json` común: `git push` y `gh pr create|merge` piden confirmación, `--force` está prohibido, el modo *bypass* está desactivado y la línea base no se puede editar. Los agentes tienen herramientas mínimas (test-creator sin Bash). | `.claude/settings.json`, `.claude/hints/seguridad-y-permisos.md` |
| Hook | `budget.js` (SessionStart y PreToolUse sobre agentes) para controlar el presupuesto. | `.claude/hooks/budget.js` |
| Aprendizaje | Unas 30 lecciones sobre fallos del propio sistema, cada una con su arreglo. | `.claude/memory/lecciones.md` |

**Qué falta, dicho claro:**

- **No hay informe de seguridad dedicado** (dependencias con `npm audit`, validación de entradas, secretos), que `metodologia-sdd.md` pide en la fase 4. Se hace en la revisión de cada historia, pero no hay un documento propio.
- **No existe ningún hook de alcance por agente.** El borrador del pitch (`docs/pitch/pitch-bicicampus.md`) cita `.claude/guards/test-creator-scope.js`, pero ese fichero no está en `main` ni en ninguna rama remota. Hay que crearlo o quitar esa frase del pitch.
- **Hubo guardarraíles que fallaron y lo aprendimos:** code-reviewer hizo `git push` y abrió la PR #39 sin confirmación (US-5) y firmó commits con una atribución incorrecta (US-6, US-7). La lección está registrada, y desde entonces `git push` y `gh pr create` están en `ask`.
- **Gap conocido:** code-writer y test-creator no ejecutan `npm run build`, así que `npm test` puede estar en verde con la build rota (US-5, US-9, US-27).

## D · Adaptabilidad: CR1 y CR2 (10 %)

*Cómo absorbió el sistema los cambios de requisitos.*

| Elemento | Estado | Prueba |
|---|---|---|
| Mecanismo | El CR entra por el mismo `/ciclo CRn`, sin otro sistema. Cambia lo que hace cada paso: story-creator marca cada historia como *nueva* o *modifica US-n*, story-publisher comenta el issue existente, spec-creator usa `modify-spec` con deltas, test-creator marca los tests `OBSOLETOS` y la rama se llama `crn-us-<n>-<slug>`. | `ciclo.md` (modo CR); `sistema-agentes.md` → «Cambios de requisitos» |
| **CR1: hecho** | 4 historias: US-12 (nueva, spec `zonas`), US-13 (modifica US-9), US-14 (modifica US-1, US-6 y US-7 en un solo change) y US-15 (modifica US-3 y US-4). PR fusionadas #67, #73, #84 y #87. | `docs/evidencias/cambios-requisitos.md`, `docs/trabajo/historias-CR1.md` |
| Tests tocados por CR1 | Un test retirado de forma explícita (`[US-9] CA10`, sustituido por `[US-13] CA11`) y uno ajustado sin cambiar el criterio (`[US-7] CA1`). | `cambios-requisitos.md` |
| Coste de CR1 | US-12 1,05 $, US-13 1,54 $, US-14 0,93 $ y ~0,49 $ de historias; falta el de US-15 (ver más abajo). | `coste-por-epica.md` |
| **CR2: pendiente** | `docs/epicas/CR2.md` está guardado íntegro, pero **no hay `historias-CR2.md`, ni changes, ni sección CR2** en `cambios-requisitos.md`. | `ls docs/trabajo/` |

**Qué falta, y es lo más urgente de este informe:**

1. Decidir si se puede lanzar `/ciclo CR2` antes de las 17:30. Si no, escribir en `cambios-requisitos.md` hasta dónde se llegó. El propio borrador del pitch ya dice que hay que contar la verdad sobre CR2.
2. Cerrar la sección CR1 de `cambios-requisitos.md`: sigue marcada «en curso» y sin coste final.

## E · Eficiencia (5 %)

*Uso del presupuesto, modelo adecuado a cada tarea y métricas.*

| Elemento | Qué hace el sistema | Prueba |
|---|---|---|
| Modelo por tarea | Sonnet para razonar (historias, spec, tests), Haiku para lo acotado (publicar, implementar contra tests ya revisados, revisar con lista cerrada), Opus nunca (así que no hay nada que justificar). | Frontmatter de los agentes |
| Decisión medida | Pasar el revisor de Sonnet a Haiku: US-1 (revisor en Sonnet) costó 1,62 $; US-2 a US-4 (Haiku) costaron entre 1,30 y 1,49 $. | `coste.md` |
| Medida por historia | `/ciclo` ejecuta `budget.js report` antes y después de cada historia y rellena una fila con coste, vueltas por bucle, PR y notas. | `coste-por-epica.md` |
| Coste total | 22,14 $ medidos de ~50 $ por persona (Total de `coste-por-epica.md`); E1 sale a ~1,40 $ por historia. | `coste-por-epica.md` |
| Control de contexto | Rutas en lugar de contenido, hallazgos como fichero, `/clear` entre tareas, máximo 2 vueltas y `vitest run` sobre el fichero afectado. | `ciclo.md`, `.claude/hints/modelos-y-presupuesto.md` |

**Qué falta, y hay que decirlo en el pitch:**

- Las cifras son una **cota**: el contador de `budget.js` se reinició varias veces, US-9 y US-19 no son medibles y solo cuentan las sesiones del CLI. Está explicado en el propio `coste-por-epica.md`.
- `coste.md` solo tiene la fila de una persona (Ballenarcas). Cada miembro tiene que ejecutar `node .claude/hooks/budget.js report` y añadir la suya.
- `coste-por-epica.md` no recoge todavía US-15 y las historias de E3 y E4 posteriores a las que ya aparecen; revisar que la suma coincida con `main`.

## Los otros bloques de la rúbrica, de pasada

El resto de la nota no depende del sistema de agentes, pero lo condiciona.

| Criterio | Peso | Estado |
|---|---|---|
| F · Producto (E1–E4 y CR en `main`) | 15 % | E1 5/5 y E2 6/6 hechas, CR1 4 historias, E3 3 de 7 y E4 2 de 7 (US-26 y US-27). CR2 sin empezar. |
| G · Equipo | 10 % | `git log` sin merges: Ballenarcas 51, rubén 34, Fog 16 y jorge 10 commits. Falta el mapa de quién diseñó qué agente. |
| H · Pitch | 15 % | Borrador en `docs/pitch/pitch-bicicampus.md`. Tiene cifras desfasadas (ver abajo). |

## Cifras que no coinciden con el repo

La rúbrica avisa de que perder puntos por cifras distintas es habitual. Estas del borrador del pitch ya no coinciden con `origin/main`:

| Cifra del pitch | Valor actual en `main` |
|---|---|
| 175 tests | 191 |
| 18 historias en `main` | 20 (E1 5, E2 6, CR1 4, E3 3, E4 2) |
| 46 informes de revisión | 50 |
| 18,88 $ medidos | 22,14 $ |
| E3 3/7 y E4 1/7 | E3 3/7 y E4 2/7 |
| Hook `test-creator-scope.js` | No existe |

## Acciones antes de las 17:30

1. Decidir sobre CR2 y completar `cambios-requisitos.md` (D).
2. Crear el hook de alcance de test-creator, o quitarlo del pitch (C).
3. Añadir a `sistema-agentes.md` quién diseñó cada agente y completar las filas de coste de cada persona (A, E, G).
4. Recalcular las cifras del pitch con el bloque de abajo (H).

```bash
git fetch origin && git switch main && git pull
ls openspec/specs | wc -l
grep -rhoE "^\s*(it|test)\(" apps/api/test apps/web/src/test | wc -l
ls docs/trabajo/revisiones | wc -l
git log --oneline | grep -oE 'us-[0-9]+' | sort -u | wc -l
```
