---
name: Historia de usuario
about: Historia derivada de una épica (la crea el equipo o su agente de requisitos)
title: "[US-<n>] <verbo + objeto>"
labels: historia
---

Parte de la épica <ID> (por ejemplo E2) · fichero: docs/epicas/<ID>.md

## Historia
Como **<rol>** quiero **<acción>** para **<beneficio>**.

## Criterios de aceptación
```gherkin
Escenario: CA1 <nombre>
  Dado <contexto>
  Cuando <acción>
  Entonces <resultado>
```

## Reglas de la épica que cubre
- E2 R5 (BATERIA_INSUFICIENTE)

## Estimación
S | M | L

## Definition of Done
- [ ] Spec OpenSpec actualizada (change: `<id>`)
- [ ] Un test por CA, en verde
- [ ] Revisión de seguridad sin hallazgos altos
- [ ] Fusionada en `main` con el CI en verde
