---
name: open-issue
description: Crea o comenta issues de historia en GitHub con el formato del equipo.
---

Publica una historia como issue. Título: `[US-<n>] <verbo + objeto>`, p. ej. `[US-7] Reportar una incidencia`.

## 1. Buscar duplicados

`gh issue list --label historia --search "[US-<n>]"`

## 2. Si no existe: crear

Escribe el cuerpo en un fichero temporal y ejecuta:
`gh issue create --title "[US-<n>] …" --label historia --assignee "@me" --body-file <tmp>`

`@me` es la persona con la sesión de `gh` activa, es decir, quien lanzó el ciclo.

Cuerpo:
```
Parte de la épica <ID>

Épica: docs/epicas/<ID>.md

## Criterios de aceptación
<Gherkin copiado tal cual>
```

## 3. Si existe (modo CR): comentar

`gh issue comment <n> --body-file <tmp>` con qué cambia y `Afectada por CRn`.

## Reglas

- Si falta la label: `gh label create historia`.
- Usa siempre `--body-file`, nunca el cuerpo en línea, para evitar problemas de comillas.
- Nunca: cerrar, borrar o editar issues de otros. Al comentar (modo CR) no cambies el asignado.

## Devuelve

`US-<n> → #<número>`
