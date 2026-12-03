---
name: modify-spec
description: Modifica una spec de OpenSpec YA EXISTENTE mediante un delta (MODIFIED/ADDED/REMOVED). Úsala cuando un CR o una historia cambie una capacidad que ya tiene spec en `openspec/specs/`, cuando el DEV rechace la spec (NOT APPROVED) o cuando test-creator/code-reviewer la marquen como errónea o ambigua. Solo planificación: no escribe tests ni código.
allowed-tools: Read, Grep, Glob, Write, Edit, Bash(openspec:*), Bash(gh issue view:*)
---

Cambia el comportamiento de una capacidad existente expresándolo como **delta** en un change de OpenSpec, sin reescribir la spec principal a mano.

**Límite**: solo planificación. No toques código, tests, `docs/epicas/`, `.claude/settings.json`, hooks, workflows ni `.git/**`. No publiques issues ni hagas commit/push. La spec manda sobre el código: si discrepan, se corrige la spec y luego el código (otro agente).

## Entrada

Una de estas, más la ruta de la spec afectada:

- **CR**: `docs/epicas/CR<n>.md` y las historias nuevas/cambiadas derivadas.
- **Rechazo del DEV** (NOT APPROVED): sus comentarios.
- **Spec errónea o ambigua** (de test-creator / code-reviewer): el punto exacto señalado.

## Pasos

1. **Entender el cambio**
   - Lee el CR / comentarios / informe **desde el fichero** y la historia (`gh issue view <n>`, solo lectura).
   - Lee la spec actual `openspec/specs/<capacidad>/spec.md` (o, si ya hay un change en curso, su delta `openspec/changes/<nombre>/specs/<capacidad>/spec.md`) y la épica de origen.
   - Identifica qué requisitos y escenarios cambian, cuáles son nuevos y cuáles se eliminan. Si es un CR, lista explícitamente historias/escenarios afectados vs nuevos.

2. **Comprobar que existe la capacidad**
   - Si no existe spec para ella, **para y usa `create-spec`**.

3. **Preparar el change**
   - `openspec list --json`; si `"root": null`, para y avisa (no ejecutes `openspec init`).
   - Si el change ya existe (bucle de corrección), **continúalo**; si no, el change escribiendo con Write `openspec/changes/<nombre>/.openspec.yaml` (`schema: spec-driven`, `created: <AAAA-MM-DD>`; `openspec new change` pide permiso) (CR: un change nuevo, nunca parchear código ni specs archivadas).
   - Genera los artefactos previos que `openspec status --change "<nombre>" --json` exija para `specs` siguiendo `openspec instructions <id> --change "<nombre>" --json` (su `template` y `rules` son restricciones tuyas, no las copies). El `design` lo escribes en el paso 5, junto al delta. **No crees `tasks`**: es posterior a la aprobación.

4. **Escribir el delta** en `openspec/changes/<nombre>/specs/<capacidad>/spec.md`:

   ```markdown
   ## MODIFIED Requirements

   ### Requirement: <nombre EXACTO del requisito existente>

   El sistema DEBE <comportamiento completo y actualizado>. (Origen: <ÉPICA/CR>, [US-<n>])

   #### Scenario: [US-<n>] CA<k> <qué se comprueba>

   - **Dado** … **Cuando** … **Entonces** …

   ## ADDED Requirements

   ### Requirement: <nuevo>

   …

   ## REMOVED Requirements

   ### Requirement: <nombre exacto>

   **Motivo**: <por qué>. **Migración**: <qué lo sustituye, si aplica>.
   ```

   - En `MODIFIED` copia el requisito completo y edítalo; el nombre debe coincidir exactamente con el de la spec principal. Incluye **todos** sus escenarios vigentes, no solo el cambiado.
   - Mantén las convenciones: id `[US-<n>] CA<k>` en cada escenario, códigos de error exactos de la épica/CR con `{ code, message }`, funciones puras con `now` inyectado, `Europe/Madrid`, céntimos enteros, sin login/mapa/GPS/tiempo real.
   - Aplica las mismas garantías de calidad: simetría `DEBE` ↔ `Scenario` (sin obligaciones `DEBE` huérfanas sin `THEN` que las compruebe), escenarios negativos verificables en TDD rojo (p. ej. `404` con comprobación de control `200` en la misma ruta o `{ code, message }` de la épica) y cero menciones a `"pregunta abierta"` o `"sin especificar"` en `Requirement` o `Scenario` activos.
   - Cambia solo lo necesario; no reformules requisitos que no se ven afectados.

5. **Redactar `design.md`** (misma pasada, para que el DEV apruebe spec y design juntos)
   - Mismo formato que en `create-spec` (paso 5): sección **`## Interfaz y datos de prueba`** con endpoints, funciones puras con firma y datos de partida. En un CR describe la interfaz nueva o cambiada y los datos de partida de los escenarios `ADDED`/`MODIFIED`; no repitas lo que no cambia.
   - Si la historia incluye UI, especifica también en esa sección (solo lo nuevo o cambiado): **componentes/rutas de vista** en `apps/web/src/` (por defecto `<App />`), **elementos visibles y accesibles** que comprobarán los tests (labels exactos, botones/roles, textos clave, euros con coma decimal, cómo se muestra cada error de negocio) y **peticiones `fetch('/api/...')`** con respuestas JSON de ejemplo que mockeará el test, trazadas a las specs de API existentes.
   - El design no añade ni cambia comportamiento; lo no resuelto va a `## Preguntas abiertas`.

6. **Validar**
   - Pasa la autorrevisión del agente `spec-creator` (sección «Antes de entregar»): cada `Entonces` falla sin código, los datos se pueden construir, todo tiene nombre, los resultados son exactos, no hay texto huérfano y cada error tiene su `code`.
   - `openspec validate "<nombre>"` hasta que pase.
   - Comprueba que cada criterio nuevo o cambiado tiene escenario, que ningún escenario contradice requisitos no modificados de `openspec/specs/` y que no quedan escenarios obsoletos.
   - Comprueba que ningún `Requirement` o `Scenario` activo conserva referencias a `"pregunta abierta"` o `"sin especificar"` (las dudas sin resolver deben quedar marcadas como `BLOQUEADO`).

7. **Dudas**
   - Lo ambiguo no se supone: añade `## Preguntas abiertas`, marca los escenarios afectados como **BLOQUEADO** y devuélvelas al DEV. Si la ambigüedad nace en la épica o la historia, dilo: el arreglo es allí.

## Bucle de corrección

Máximo 2–3 vueltas por bucle. Si no converge, escala al DEV con las dudas pendientes en lugar de seguir iterando.

## Salida

Resumen corto: change y spec modificada, tabla de cambios (requisito → ADDED/MODIFIED/REMOVED y motivo), historias existentes afectadas vs nuevas (si es CR), qué comprobará de nuevo test-creator y preguntas abiertas. Termina pidiendo la aprobación del DEV: **no te apruebes a ti mismo**.
