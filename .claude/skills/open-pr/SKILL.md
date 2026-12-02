---
name: open-pr
description: Abre la PR de una historia aprobada por code-reviewer.
---

Abre la PR de una historia que `code-reviewer` ya aprobó. `main` siempre en verde.

## Antes de empezar

- Comprueba que estás en la rama `us-<n>-<slug>` (o `crn-us-<n>-<slug>`), no en `main`.
- Comprueba que `npx vitest run` está en verde. Si falla, para y avisa.

## Pasos

1. `git push -u origin <rama>`. Pide confirmación; nunca `--force`.
2. Escribe el cuerpo en un fichero temporal y ejecuta:
   `gh pr create --base main --title "[US-<n>] …" --body-file <tmp>`

Cuerpo:
- `Closes #<issue>`
- Ruta de la spec.
- Tabla `CA<m>` → test.
- Resumen del veredicto del revisor.

## Reglas

- Sin línea Co-Authored-By.
- Nunca: fusionar, activar auto-merge, hacer push forzado.

## Devuelve

La URL de la PR.
