# Lecciones

El registro completo, con fecha y enlace, lo escribe `/ciclo` en [`.claude/memory/lecciones.md`](../../.claude/memory/lecciones.md). Aquí va solo qué cambiaríamos.

## Qué cambiaríamos (borrador, a completar por el equipo)

- **Leer la épica entera desde el primer agente.** E1 se cerró sin pantalla porque ningún agente miraba el `## Wireframe orientativo`. Hubo que añadir después una historia de UI (US-5) y enseñar a story-creator a leer el wireframe.
- **Pedir a la spec nombres y valores exactos desde el principio.** Las primeras vueltas fueron por specs que no nombraban la función, los campos o el código de error que el test iba a comprobar.
- **Los tests no ven cómo queda la pantalla.** US-5 pasaba sus 10 tests con las cifras pegadas y sin estilos. Lo arreglamos con estilos base decididos una vez (`index.css`); además, quien fusiona debería abrir la pantalla antes.
- **Diseñar los permisos de Bash con los agentes, no después.** Los agentes pedían permiso en cada `cd`, `cat` o heredoc hasta que se añadió la regla «Uso de Bash».
- **Comprobar lo mismo que comprueba el CI.** En US-5, `npm test` estaba en verde pero `npm run build` fallaba por un tipo; code-writer y code-reviewer deberían ejecutar también el build (pendiente de añadir a los agentes).
- **Un guardarraíl de texto no basta.** En US-5, code-reviewer subió la rama y abrió la PR sin pedir la confirmación que exige `CLAUDE.md`. La confirmación tiene que estar en los permisos, no solo en el prompt.
- **No depender del CI para integrar.** Con GitHub Actions caído, la rama `develop` permitió seguir, pero retrasó la entrada en `main`.
