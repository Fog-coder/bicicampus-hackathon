---
name: redact-gherkin
description: Reglas para redactar historias de usuario y criterios de aceptación en Gherkin. Úsala al escribir o corregir historias.
---

# Redactar historias y criterios Gherkin

## Historia

- Título: `[US-<n>] <verbo + objeto>`.
- Texto: "Como <rol> quiero <acción> para <beneficio>".
- El rol sale de los roles definidos en `docs/epicas/E0.md`. No inventes otros.

## Criterios

- Numerados `CA<m>`, cada uno con su `Escenario:` y los pasos `Dado / Cuando / Entonces` (en castellano).
- Un criterio comprueba una sola cosa, con valores concretos: importes en céntimos, horas en Europe/Madrid y códigos de error exactos de la épica.
- Cubre el camino feliz y cada error o regla de negocio que cite la épica. Nada que la épica no diga.

## Ejemplo

```gherkin
[US-1] Reservar una bicicleta
Como estudiante quiero reservar una bicicleta para llegar al campus sin esperar.

CA1
Escenario: reserva correcta
  Dado una bicicleta libre en la estación "Campus Norte"
  Cuando el estudiante la reserva a las 08:30 (Europe/Madrid)
  Entonces la respuesta es 201 y la reserva queda en estado "activa"

CA2
Escenario: bicicleta ya reservada
  Dado una bicicleta con una reserva activa
  Cuando otro estudiante intenta reservarla
  Entonces la respuesta es 409 { "code": "BIKE_ALREADY_RESERVED" }
```

## Checklist final

- [ ] Verificable: se puede comprobar con un test.
- [ ] Sin ambigüedad: un solo resultado posible.
- [ ] Trazable a la épica: cada criterio cita algo que la épica dice.
- [ ] Sin detalles de UI que la épica no pida. Lo que dibuja su `## Wireframe orientativo` sí lo pide: va en criterios de UI («Cuando el usuario abre la pantalla… Entonces ve…»), separados de los de API.
