# Coste

Cada persona ejecuta `node .claude/hooks/budget.js report` en su máquina y añade su fila. El desglose por historia está en [`coste-por-epica.md`](coste-por-epica.md).

| Persona | Total $ de 50 $ | Fecha | Qué hizo en su máquina |
|---|---|---|---|
| Ballenarcas | 8,48 | 2026-12-02 | E1 completa con `/ciclo` (US-1 a US-5, incluida la pantalla) y el diseño de agentes en la sesión del CLI |
| Ballenarcas | 18,60 | 2026-12-03 | CR1 completo (US-12 a US-17, 8,77 $), E3 US-19 a US-22 y E4 US-26 a US-28, todo con `/ciclo` (US-29 no llegó a main a tiempo) (otra máquina; el contador se reinició varias veces, ver `coste-por-epica.md`) |
| rubenmuqui | 10,31 (21 %, 2 sesiones) | 2026-12-03 16:11 | E1 completa con `/ciclo` (US-1 a US-5, incluida la pantalla) y el diseño de agentes en la sesión del CLI; hasta US-23 fusionada en `main` |
| _(resto del equipo)_ | | | |

`budget.js` solo cuenta las sesiones del CLI. Los arreglos del sistema de agentes hechos desde la app de escritorio (PR #37 y #40) no aparecen aquí.

## Reflexión (borrador, a completar por el equipo)

- **Una historia cuesta unos 1,40 $ de punta a punta**, incluidas las vueltas de corrección: E1 son 7,01 $ por 5 historias.
- **Las vueltas están sobre todo en la spec.** En E1 hubo 6 vueltas de spec, 3 de tests y 1 de código: US-1 1/0/0, US-2 2/1/0, US-3 1/1/0, US-4 1/0/0 y US-5 1/1/1. Las de US-1 y US-2 fueron por specs ambiguas, corregidas con la autorrevisión de 6 puntos de spec-creator; las de US-4 y US-5, para decidir preguntas abiertas en la puerta 2.
- **Haiku donde el trabajo está acotado.** code-writer implementa contra tests ya revisados y code-reviewer comprueba una lista cerrada. Con el revisor en Haiku, US-2 a US-4 costaron entre 1,30 y 1,49 $, frente a 1,62 $ de US-1 con el revisor en Sonnet.
- **La pantalla salió más barata que una historia de API:** US-5 costó 1,16 $. Además, los estilos se decidieron una sola vez en `index.css` y code-writer solo aplica clases.
- **Un cambio de requisitos cuesta lo mismo que una épica por historia:** CR1 fueron 8,77 $ por 6 historias (~1,46 $), frente a 1,40 $ en E1. Las historias que modifican usan `modify-spec` sobre la spec existente, sin rediseñar nada.
- **El día 3 casi no hubo vueltas de código:** de las historias de CR1, E3 y E4 medidas aquí, solo US-17 tuvo una. Las vueltas siguen concentradas en la spec, casi siempre por decisiones pedidas en la puerta 2.
- **Límite de la medida:** `budget.js` cuenta toda la máquina, así que una sesión abierta en paralelo se suma a la historia en curso. Los tramos sin historia se apuntan como `infra` para que la suma coincida con el total.
