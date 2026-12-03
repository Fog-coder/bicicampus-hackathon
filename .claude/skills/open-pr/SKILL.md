---
name: open-pr
description: Abre la PR de una historia aprobada por code-reviewer.
---

Abre la PR de una historia que `code-reviewer` ya aprobó. `main` siempre en verde.

Rama base: la que te pase el orquestador (puede ser la rama de la épica, p. ej. `e1-estaciones-flota`). Si no te pasa ninguna: `develop` si existe en el remoto; si no, `main`.
Si no es `main` no hay CI: ejecuta antes `npm ci`, `npm run build` y `npm test` desde la raíz y pon el resultado en el cuerpo de la PR.

## Antes de empezar

- Comprueba que estás en la rama `us-<n>-<slug>` (o `crn-us-<n>-<slug>`), no en `main` ni en `develop`.
- Necesitas: número de historia e issue, nombre del change de OpenSpec y la ruta del informe de revisión.
- Comprueba que `npm test` está en verde (no `npx vitest run` desde la raíz: falla en los tests de la web por falta de `jsdom`). Si falla, para y avisa.

## Pasos

0. Escribe con Write el cuerpo de la PR en `docs/trabajo/pr-US-<n>.md` (contenido abajo). Así entra en el commit del paso 1 como evidencia.

1. Commit del trabajo de la historia (nadie más lo hace):
   `git add openspec/changes/<change> apps/ docs/trabajo/` y
   `git commit -m "feat(us-<n>): <título de la historia>"`. Sin línea Co-Authored-By.
   Comprueba antes con `git status` que no entra nada fuera de esas rutas (ni `.env*`, ni `*.db`, ni `dist/`).
2. Archiva el change en la rama, para que al fusionar `openspec/specs/` quede actualizado:
   `openspec archive <change> --yes`, y después
   `git add openspec/` y `git commit -m "chore(openspec): archivar <change>"`.
   Si el archivado falla, para y avisa: no abras la PR.
3. `git push -u origin <rama>`. Pide confirmación; nunca `--force`.
4. Escribe el cuerpo en un fichero temporal y ejecuta:
   `gh pr create --base <rama base> --title "[US-<n>] …" --body-file docs/trabajo/pr-US-<n>.md`
   (escribe antes ese fichero con Write; nada de heredocs ni `mktemp`, piden permiso)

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
