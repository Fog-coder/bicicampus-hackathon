---
name: create-spec
description: Crea la spec de OpenSpec de una capacidad NUEVA a partir de una historia de usuario (issue con label `historia`) y su épica. Úsala cuando no exista spec en `openspec/specs/` para esa capacidad. Si la capacidad ya existe, usa modify-spec. Solo planificación: no escribe tests ni código.
allowed-tools: Read, Grep, Glob, Write, Edit, Bash(openspec:*), Bash(gh issue view:*)
---

Crea la spec de una capacidad nueva como **delta** dentro de un change de OpenSpec. La spec define el comportamiento esperado y es la fuente para `test-creator` y `code-writer`.

**Límite**: solo artefactos de planificación. No toques código, tests, `docs/epicas/`, `.claude/settings.json`, hooks, workflows ni `.git/**`. No publiques issues ni hagas commit/push.

## Entrada

- Número del issue de la historia (`#<n>`) o su ruta. Si falta, pídelo.
- Épica de origen (`Parte de la épica <ID>` en el cuerpo del issue) → `docs/epicas/<ID>.md`.

## Pasos

1. **Leer la fuente**
   - `gh issue view <n>` (solo lectura): título `[US-<n>] …`, épica y criterios Gherkin.
   - Lee la épica **íntegra desde el fichero**: reglas de negocio, códigos de error, datos y requisitos no funcionales. No trabajes desde un resumen.
   - Lee `.claude/memory/decisiones.md` y `.claude/memory/glosario.md`.

2. **Comprobar que la capacidad es nueva**
   - `Glob openspec/specs/*/spec.md` y `Grep` por términos de la historia.
   - Si ya existe (total o parcialmente), **para y usa `modify-spec`**. Si solapa con otra spec, no dupliques: decide el límite y anótalo.

3. **Preparar el change**
   - `openspec list --json`; si `"root": null`, para y avisa (no ejecutes `openspec init`).
   - Nombre en kebab-case ligado a la historia (p. ej. `us-7-reportar-incidencia`). Si ya existe el change, pregunta si continuarlo.
   - el change escribiendo con Write `openspec/changes/<nombre>/.openspec.yaml` (`schema: spec-driven`, `created: <AAAA-MM-DD>`; `openspec new change` pide permiso), luego `openspec status --change "<nombre>" --json`.
   - Para cada artefacto necesario para `specs` (p. ej. `proposal`), obtén `openspec instructions <id> --change "<nombre>" --json`, sigue su `template` y `rules` (son restricciones tuyas, no las copies al fichero) y escríbelo en `resolvedOutputPath`. El `design` lo escribes en el paso 5, junto a la spec. **No crees `tasks`**: es posterior a la aprobación.

4. **Redactar la spec**
   - Ruta: `openspec/changes/<nombre>/specs/<capacidad>/spec.md` (nombre de capacidad en kebab-case, estable).
   - Estructura (delta, todo en `ADDED`):

     ```markdown
     ## ADDED Requirements

     ### Requirement: <nombre corto de la regla>

     El sistema DEBE <comportamiento comprobable>. (Origen: <ÉPICA>, [US-<n>])

     #### Scenario: [US-<n>] CA<k> <qué se comprueba>

     - **Dado** <estado inicial>
     - **Cuando** <acción>
     - **Entonces** <resultado observable>
     ```

   - Un `Requirement` por regla de negocio; al menos un `Scenario` por criterio de aceptación de la historia, con su id `[US-<n>] CA<k>` en el título (el test lo reutiliza en su nombre).
   - **Simetría `DEBE` ↔ `Scenario`**: cada `DEBE` en un `Requirement` debe estar cubierto por al menos un `THEN`; no dejes campos o reglas de la épica como `DEBE` sin escenario (proponlos al DEV en el resumen para ampliar el `CA`, o decláralos fuera de alcance de la historia; nombres y tipos de interfaz van en `design.md`).
   - **Escenarios negativos verificables en TDD rojo**: si un `THEN` puede pasar antes de existir código (p. ej. `404` sin cuerpo en una ruta nueva), especifica un `{ code, message }` de la épica o añade una comprobación de control en el mismo escenario (p. ej. `200` sobre un recurso válido en la misma ruta).
   - Incluye casos de error: HTTP `409`/`422` con `{ code, message }` y los **códigos exactos de la épica**.
   - Reglas expresadas de forma que se puedan implementar como funciones puras con `now` inyectado; horas en `Europe/Madrid`; importes en céntimos enteros.
   - Valores concretos (umbrales, plazos, códigos); sin adjetivos vagos.
   - Respeta el alcance: sin login/JWT/OAuth, mapa, GPS ni tiempo real; el producto no lleva IA.

5. **Redactar `design.md`** (misma pasada, para que el DEV apruebe spec y design juntos)
   - `openspec instructions design --change "<nombre>" --json`; sigue su `template` y escríbelo en `resolvedOutputPath`.
   - Sección obligatoria **`## Interfaz y datos de prueba`**, de donde `test-creator` saca los nombres:
     - **Endpoints**: método, ruta bajo `/api`, cuerpo de entrada y de respuesta.
     - **Funciones puras** de `apps/api/src/domain/`: fichero, nombre y firma (con `now: Date`).
     - **Datos de partida**: ids concretos de las filas sembradas (usuarios, vehículos, estaciones…) que usa cada escenario (sobre el estado semilla de `seed(db)`); si un escenario necesita datos que la semilla no tiene, las filas extra exactas (tabla y valores) que el test inserta, o los argumentos de la función pura, y la hora fija del reloj de cada escenario, con su desfase de Madrid. Cómo montar la app lo dice la skill `write-tests`: no lo repitas.
   - **Si la historia incluye UI**, la misma sección especifica además:
     - **Componentes/rutas de vista** en `apps/web/src/` (qué componente se renderiza; por defecto `<App />`).
     - **Elementos visibles y accesibles** que comprobarán los tests: labels exactos, botones/roles, textos clave, formato de euros con coma decimal (`250` → `2,50 €`) y cómo se muestra cada error de negocio.
     - **Peticiones `fetch('/api/...')`** y respuestas JSON de ejemplo que mockeará el test de UI, trazadas a las specs de API existentes.
   - El design no añade ni cambia comportamiento: todo lo que dice debe poder trazarse a un escenario de la spec. Si necesitas decidir algo que la spec no dice, no lo decidas: va a `## Preguntas abiertas`.

6. **Validar**
   - Pasa la autorrevisión del agente `spec-creator` (sección «Antes de entregar»): cada `Entonces` falla sin código, los datos se pueden construir, todo tiene nombre, los resultados son exactos, no hay texto huérfano y cada error tiene su `code`.
   - `openspec validate "<nombre>"` y corrige hasta que pase.
   - Revisa la trazabilidad: cada criterio de la historia ↔ al menos un escenario; ningún escenario huérfano; todo nombre del design se usa en algún escenario y todo escenario tiene sus nombres y datos en el design.
   - Comprueba que ningún `Requirement` o `Scenario` activo contiene referencias a `"pregunta abierta"` o `"sin especificar"` (las dudas sin resolver deben quedar marcadas como `BLOQUEADO`).

7. **Dudas**
   - Lo ambiguo no se supone: añade al final `## Preguntas abiertas` en la spec, marca los escenarios afectados como **BLOQUEADO** y devuélvelas al DEV.

## Salida

Resumen corto para la revisión del DEV: ruta del change, de la spec y del `design.md`, criterios cubiertos (tabla criterio → escenario), decisiones tomadas y preguntas abiertas. Termina pidiendo su aprobación: **no te apruebes a ti mismo** ni pases a tests.
