# Modelos y presupuesto

Cada miembro tiene **~50 $ de crédito de API** (≈ 200–250 $ por equipo). Cuando se acaba, se acaba: no hay recargas.

## Qué modelo para qué

| Modelo | Úsalo para | Precio orientativo (USD por millón de tokens, entrada/salida) |
|---|---|---|
| **Haiku** | Tareas mecánicas: clasificar, formatear, mover datos a issues, resúmenes, lint de specs | 0,10 / 0,50 |
| **Sonnet** (por defecto) | Requisitos, specs, código y tests: el caballo de batalla | 2 / 10 |
| **Opus** | **Solo** decisiones difíciles: arquitectura del sistema de agentes, revisión de seguridad final. Justificadlo en `docs/evidencias/` | 4 / 20 |
| ~~Fable~~ | No disponible en este evento | — |

Definid el modelo en el frontmatter de cada agente (`model: haiku|sonnet|opus`). Elegir bien el modelo **puntúa** en la rúbrica (criterio de eficiencia).

## Cómo no quemar el crédito

1. **Mirad la statusline**: muestra el coste de la sesión y el acumulado de vuestra máquina (🟢 🟠 🔴).
2. **`/clear` entre tareas** distintas. El contexto largo se paga en cada turno.
3. **Contexto acotado por agente**: cada subagente recibe solo lo que necesita, como rutas de fichero, no copias del contenido.
4. **No lancéis subagentes en bucle** sin un tope de iteraciones (máx. 2–3 vueltas de corrección).
5. **Tests rápidos**: `vitest run` sobre el fichero afectado, no toda la suite en cada paso.
6. **Repartid el trabajo**: 4–5 personas con sesiones en paralelo y en ramas distintas cunden más que una sola sesión gigante.
7. **Medid**: al final, `node .claude/hooks/budget.js report > docs/evidencias/coste-<vuestro-nombre>.md`.

> La statusline usa el coste que estima Claude Code (`cost.total_cost_usd`). La facturación real puede variar un poco; tomadlo como indicador, no como factura.
