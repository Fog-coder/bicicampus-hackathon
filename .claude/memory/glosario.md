# Glosario técnico

El glosario del dominio está en `docs/epicas/E0.md`. Aquí solo va cómo se llama cada concepto en el código, para que todas las historias usen los mismos nombres.

| Concepto (E0) | Tabla | Endpoint(s) | Capacidad OpenSpec | Desde |
|---|---|---|---|---|
| Salud de la API | — | `GET /api/health` | `api-base` | bootstrap-monorepo |
| Error de negocio | — | 409/422 `{ code, message }` | `api-base` | bootstrap-monorepo |
| Estación, dock, disponibilidad | `estacion`, `vehiculo` | `GET /api/estaciones` | `estaciones-disponibilidad` | US-1 (#24) |
| Cálculo de disponibilidad y semáforo | — | función pura `calcularDisponibilidad` (`domain/estaciones.ts`) | `estaciones-disponibilidad` | US-1 (#24) |
