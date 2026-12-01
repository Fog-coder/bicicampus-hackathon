# Cómo se evalúa

**El sistema de agentes pesa el 60 %. La aplicación, el 15 %.**

| Bloque | Criterio | Peso |
|---|---|---|
| **Sistema de agentes (60 %)** | A · Diseño del sistema: roles, contratos de entrada y salida, orquestación, memoria, elección de modelos | 20 % |
| | B · SDD real: specs como fuente de verdad, changes OpenSpec y trazabilidad épica → test | 15 % |
| | C · Guardarraíles y calidad: puertas humanas, hooks, revisión independiente, tests y seguridad | 10 % |
| | D · Adaptabilidad: cómo absorbió el sistema CR1 y CR2 | 10 % |
| | E · Eficiencia: uso del presupuesto, modelo adecuado a cada tarea y métricas | 5 % |
| **Producto (15 %)** | F · Funcionalidad de E1–E4 y CR en `main`, funcionando y con tests | 15 % |
| **Equipo (10 %)** | G · Todos han contribuido (se mira el `git log` y quién diseñó qué agente) | 10 % |
| **Pitch (15 %)** | H · Claridad, demo, respuestas al jurado | 15 % |

Escala de 1 a 5 por criterio, con descriptores. La rúbrica completa se enseña el día 1.

## Lo que el jurado mirará en vuestro repo

Los coaches revisan el repo **antes** del pitch (día 3, 17:30, al congelar el código). Lo que no esté en `main`, no existe. Rellenad `docs/evidencias/`:

| Fichero | Contenido |
|---|---|
| `sistema-agentes.md` | Mapa de agentes (diagrama), qué hace cada uno, su modelo, sus entradas y salidas y sus puertas humanas |
| `trazabilidad.md` | Al menos 1 ejemplo completo: épica → historia → criterio de aceptación → spec → test → commit |
| `cambios-requisitos.md` | Cómo entraron CR1 y CR2: qué agente, qué changes, qué se rehízo y cuánto costó |
| `coste.md` | Coste por persona (`budget.js report`) y reflexión sobre qué fue caro y por qué |
| `lecciones.md` | Qué cambiaríais |

**Las cifras del pitch tienen que coincidir con las del repo.** En la edición anterior varios equipos perdieron puntos por números distintos en el pitch, el README y el código.
