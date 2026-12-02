---
name: open-issue
description: Crea o comenta issues de historia en GitHub con el formato del equipo.
---

Publica una historia como issue. Título: `[US-<n>] <verbo + objeto>`, p. ej. `[US-7] Reportar una incidencia`.

## 1. Buscar duplicados

`gh issue list --label historia --search "[US-<n>]"`

## 2. Si no existe: crear

Lee la historia con Read y escribe el cuerpo COMPLETO con Write en `docs/trabajo/issues/US-<n>.md`,
copiando el texto tal cual (nada de heredocs ni ficheros temporales por Bash: piden permiso). **No extraigas los criterios con awk, sed ni grep**:
un fallo de expresión regular publica issues vacíos. Después ejecuta:
`gh issue create --title "[US-<n>] …" --label historia --assignee "@me" --body-file docs/trabajo/issues/US-<n>.md`

`@me` es la persona con la sesión de `gh` activa, es decir, quien lanzó el ciclo.

Cuerpo:
```
Parte de la épica <ID>

Épica: docs/epicas/<ID>.md

## Criterios de aceptación
<Gherkin copiado tal cual>
```

## 3. Comprobar lo publicado

Tras cada `create` (o `edit`), ejecuta `gh issue view <n> --json body -q .body` y comprueba que el cuerpo
contiene TODOS los `CA<m>` de esa historia y la línea `Parte de la épica <ID>`.
Si falta algo, corrige el cuerpo con `gh issue edit <n> --body-file docs/trabajo/issues/US-<n>.md` y vuelve a comprobar (máx. 2 veces).

## 4. Si existe (modo CR): comentar

`gh issue comment <n> --body-file docs/trabajo/issues/US-<n>.md` con qué cambia y `Afectada por CRn`.

## Reglas

- Si falta la label: `gh label create historia`.
- Usa siempre `--body-file`, nunca el cuerpo en línea, para evitar problemas de comillas.
- Si cualquier comando falla, PARA y avisa con el error. No sigas publicando el resto.
- `gh issue edit` solo para corregir el cuerpo de un issue que acabas de crear en esta misma ejecución,
  o de uno de historia asignado a `@me` cuyo cuerpo no tiene sus `CA<m>`. Nunca cambies título, label ni asignado.
- Nunca: cerrar, borrar ni editar issues de otros. Al comentar (modo CR) no cambies el asignado.

## Devuelve

`US-<n> → #<número>`
