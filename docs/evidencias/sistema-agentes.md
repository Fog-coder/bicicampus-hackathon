# Sistema de agentes

## Mapa

El comando `/ciclo <id>` (`.claude/commands/ciclo.md`) orquesta el ciclo completo de una épica (`E1`…) o de un cambio de requisitos (`CR1`, `CR2`), desde las historias hasta abrir la PR. Las personas intervienen en tres puntos: aprobar las historias, aprobar la spec y fusionar la PR.

```mermaid
flowchart LR
    start(["👤 /ciclo EX o CRn"]) --> SC

    subgraph REQ["Requisitos"]
        EX[/"EX.md (épica) o CRn.md (cambio)"/] --> SC
        PREV[/"historias y specs existentes<br/>(solo modo CR)"/] -.-> SC
        g1[["redact-gherkin.skill"]] -.-> SC
        SC["story-creator<br/>Sonnet"] --> ST[/"Story.md"/]
        ST --> H1{"👤 DEV<br/>¿aprueba historias?"}
        H1 -- NOT APPROVED --> SC
        H1 -- APPROVED --> SP["story-publisher<br/>Haiku"]
        g2[["open-issue.skill"]] -.-> SP
        SP --> ISS[("GitHub issue")]
    end

    subgraph SPEC["Spec"]
        ISS --> SPC["spec-creator<br/>Sonnet"]
        g3[["create-spec.skill"]] -.-> SPC
        g4[["modify-spec.skill"]] -.-> SPC
        SPC --> SPM[/"Spec.md + design.md"/]
        SPM --> H2{"👤 DEV<br/>¿aprueba spec?"}
        H2 -- NOT APPROVED --> SPC
    end

    subgraph IMPL["Implementación y calidad"]
        H2 -- APPROVED --> TC["test-creator<br/>Sonnet"]
        g6[["write-tests.skill"]] -.-> TC
        g7[["implement-api.skill<br/>implement-web.skill"]] -.-> CW
        TC -- "BLOQUEADO: spec ambigua" --> SPC
        TC --> TF[/"test file"/]
        TF --> TR["code-reviewer (tests)<br/>Haiku"]
        TR -- "tests do not match the spec" --> TC
        TR -- TESTS OK --> CW["code-writer<br/>Haiku"]
        CW --> CF[/"code files"/]
        CF --> CR["code-reviewer (code)<br/>Haiku"]
        g5[["open-pr.skill"]] -.-> CR
        CR -- Reject code --> CW
    end

    TR -- "wrong or ambiguous spec" --> SPC
    CR -- "wrong or ambiguous spec" --> SPC
    CR -- APPROVED --> PR[("Open PR")]
    PR --> H3(["👤 Merge PR"])
```

| Agente | Fase | Modelo | Entrada | Salida | Herramientas / skills | Puerta humana |
|---|---|---|---|---|---|---|
| `/ciclo` (orquestador) | — | modelo de la sesión (Sonnet) | id de la épica o del CR | ciclo completo hasta la PR abierta | Agent, WebFetch | lanzarlo y fusionar la PR al final |
| story-creator | Requisitos | Sonnet | `docs/epicas/<id>.md` | `docs/trabajo/historias-<id>.md` con historias y criterios Gherkin | `redact-gherkin.skill` | **DEV aprueba las historias**; si no, vuelve a story-creator |
| story-publisher | Requisitos | Haiku | historias aprobadas | issues de historia en GitHub | `open-issue.skill` | — (solo publica lo ya aprobado) |
| spec-creator | Spec | Sonnet | issue de la historia | `openspec/changes/<change>/specs/<capacidad>/spec.md` y `design.md` del mismo change (sección `Interfaz y datos de prueba`) | `create-spec.skill`, `modify-spec.skill` | **DEV aprueba spec y design juntos**; si no, vuelve a spec-creator |
| test-creator | Calidad | Sonnet | `Spec.md` aprobada y su `design.md` (y, en corrección, hallazgos en `docs/trabajo/revisiones/`) | fichero de tests en `apps/api/test/` (API) y/o `apps/web/src/test/` (UI, Vitest + `@testing-library/react`), un test por criterio, o `BLOQUEADO` si la spec es ambigua | `write-tests.skill`; Read, Grep, Glob, Write, Edit (sin Bash) | — |
| code-writer | Implementación | Haiku | fichero de tests, la spec y su `design.md` | ficheros de código en `apps/api/src/` y/o `apps/web/src/` | `implement-api.skill` (tests de API), `implement-web.skill` (tests de UI) o ambas | — |
| code-reviewer (tests) | Calidad | Haiku | spec, `design.md` y tests (`apps/api/test/`, `apps/web/src/test/`), antes de que exista código | tests OK → code-writer · los tests no reflejan la spec → test-creator · spec incorrecta o ambigua → spec-creator | — | — (revisor independiente) |
| code-reviewer (código) | Calidad | Haiku | spec, `design.md`, tests ya validados y código; si hay cambios en `apps/web/`, también `tsc` de la web y los RNF de `E0.md` | APPROVED → abre la PR · Reject code → code-writer · spec incorrecta o ambigua → spec-creator | `open-pr.skill` | — (revisor independiente); la PR la fusiona una persona |

code-reviewer es un solo agente que interviene dos veces con entradas distintas. Siempre devuelve el trabajo al **primer eslabón roto** de la cadena spec → tests → código. Los hallazgos viajan como fichero (`docs/trabajo/revisiones/US-<n>-<tests|code>-v<k>.md`), no en el prompt, para no cargar el contexto del orquestador y dejar trazadas las vueltas.

Cada bucle de corrección (historias, spec, revisión de tests y revisión de código) tiene un máximo de **2 vueltas**. Si se supera, el ciclo se para y pide ayuda a una persona.

## Historias de API y de UI

`/ciclo` soporta ambas con los mismos agentes y puertas:

| Capa | Tests | Skill de código | Código |
|---|---|---|---|
| API | `apps/api/test/<épica>-us-<n>.test.ts` (Supertest o funciones puras) | `implement-api` | `apps/api/src/` |
| UI | `apps/web/src/test/<épica>-us-<n>.test.tsx` (Vitest + `@testing-library/react`, `jsdom`, `fetch` mockeado) | `implement-web` | `apps/web/src/` |

Una historia puede tener ambas. Los tests de UI corren con `npm test` y el CI actual, sin dependencias nuevas. La UI no se prueba con Playwright dentro de `/ciclo` (ver `.claude/memory/decisiones.md`).

## Cambios de requisitos (modo CR)

Un CR entra por el mismo `/ciclo` (`/ciclo CR1`), con los mismos agentes y las mismas puertas humanas. Solo cambia lo que hace cada paso:

| Paso | Qué cambia en modo CR |
|---|---|
| Entrada | `CRn.md` se guarda íntegro en `docs/epicas/` sin tocar E0–E5. Se apunta el coste inicial (`budget.js report`). |
| story-creator | Recibe además las épicas, historias y specs existentes. Marca cada historia como **nueva** o **modifica US-n**. |
| story-publisher | Las nuevas crean issue. Las modificadas comentan el issue existente (`Afectada por CRn`) y reutilizan su número. |
| spec-creator | Las modificadas usan `modify-spec.skill` sobre la spec existente, sin crear otra; las nuevas usan `create-spec.skill`. Primero cambia la spec y después el código. |
| Rama | `crn-us-<n>-<slug>`, para no chocar con la rama original de la historia. |
| test-creator | Ajusta los tests de los criterios que cambian y añade los nuevos, sin borrar los que siguen vigentes. |
| code-writer y code-reviewer | Sin cambios. |
| Final | Añade una sección `## CRn` a `docs/evidencias/cambios-requisitos.md`: historias, specs, PR, tests, vueltas de corrección y coste (final − inicial). |

## Memoria compartida

La memoria del sistema vive en `.claude/memory/`, versionada en git: cualquier persona o agente, en cualquier máquina, lee lo mismo. La memoria personal de Claude Code no se comparte, así que no sirve para un equipo.

| Fichero | Qué guarda | Lo escribe | Lo leen |
|---|---|---|---|
| `decisiones.md` | Decisiones de diseño y alcance que no están en épicas ni specs | `/ciclo` al terminar cada historia, y las personas | story-creator, spec-creator, code-reviewer |
| `glosario.md` | Nombre en el código de cada concepto: tabla, endpoint y capacidad OpenSpec | `/ciclo` al terminar cada historia | spec-creator, code-writer |
| `lecciones.md` | Fallos del propio sistema de agentes y su arreglo | `/ciclo` al terminar cada historia, y las personas | retrospectiva del equipo |

- **No duplica fuentes de verdad:** el comportamiento está en `openspec/specs/`, el dominio en `E0.md` y los patrones de código en las skills. La memoria guarda solo lo que no cabe en ninguno.
- **Un solo escritor por historia:** el orquestador, al final del ciclo y a partir de los informes y las puertas. Los subagentes solo leen, así no pagan contexto escribiendo ni se contradicen.
- **Corta y de solo añadir:** una línea por entrada, con fecha y enlace, y menos de ~80 líneas por fichero, porque los agentes la leen en cada ciclo.

## Por qué este diseño

- **Una responsabilidad por agente y contratos por fichero.** Cada agente recibe rutas (`EX.md`, `Story.md`, `Spec.md`, tests y código) y deja otro fichero. Así se ve la trazabilidad épica → historia → spec → test → código → PR.
- **Puertas humanas donde un error sale más caro:** en las historias (qué se construye), en la spec (la fuente de verdad) y en el merge (lo que entra en `main`).
- **Tests antes que código, y revisados antes de escribirlo.** test-creator escribe los tests desde la spec y code-reviewer los compara con ella, criterio a criterio, antes de que exista código. Cuesta arrancar el revisor una vez más por historia, pero cuando un test está mal se corrige sin tirar una vuelta de code-writer ni una revisión de código. Sobre todo, evita el caso más peligroso: tests y código mal de la misma forma, con todo en verde.
- **Revisor independiente.** code-reviewer no escribe código y devuelve el trabajo al primer eslabón roto: a la spec, a los tests o al código.
- **Los cambios de requisitos no necesitan otro sistema.** Un CR recorre el mismo ciclo con las mismas puertas; solo cambia qué hace cada agente (modificar en lugar de crear). Así el sistema absorbe CR1 y CR2 sin rediseñarse, y cada CR queda trazado y con su coste.
- **Modelo según la tarea:**
  - Sonnet donde hay que razonar: historias, spec y tests.
  - Haiku en tareas mecánicas o muy acotadas: publicar issues, implementar contra tests ya escritos y revisar. La revisión pasó de Sonnet a Haiku para ahorrar presupuesto: es una comprobación acotada (cada `CA<m>` contra su test, los tests en verde y los estándares de una lista), con la spec y los tests ya aprobados por una persona o revisados antes.
  - Opus no se usa en el ciclo.

## Qué no automatizamos (y por qué)

- **Aprobar historias y specs.** Lo hace una persona del equipo: un agente no se aprueba a sí mismo, y un error de alcance en esta fase se arrastra por todo lo demás.
- **Fusionar la PR.** Solo cuenta lo que está en `main`, así que esa decisión la toma una persona con el CI en verde.
- **La base técnica.** El monorepo, `createApp(db)`, el formato de errores y los tests de humo no salen de ninguna historia, así que no pasan por `/ciclo`. Se hicieron como change de OpenSpec (`bootstrap-monorepo`, capacidad `api-base`) con aprobación humana, antes de E1, para que todas las historias partan de la misma base.
- **Editar las épicas.** Son la entrada oficial de la organización: se descargan íntegras y no se tocan.
