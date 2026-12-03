# Glosario técnico

El glosario del dominio está en `docs/epicas/E0.md`. Aquí solo va cómo se llama cada concepto en el código, para que todas las historias usen los mismos nombres.

| Concepto (E0) | Tabla | Endpoint(s) | Capacidad OpenSpec | Desde |
|---|---|---|---|---|
| Salud de la API | — | `GET /api/health` | `api-base` | bootstrap-monorepo |
| Error de negocio | — | 409/422 `{ code, message }` | `api-base` | bootstrap-monorepo |
| Estación, dock, disponibilidad | `estacion`, `vehiculo` | `GET /api/estaciones` | `estaciones-disponibilidad` | US-1 (#24) |
| Cálculo de disponibilidad y semáforo | — | función pura `calcularDisponibilidad` (`domain/estaciones.ts`) | `estaciones-disponibilidad` | US-1 (#24) |
| Ficha de estación con sus vehículos | `estacion`, `vehiculo` | `GET /api/estaciones/:id` (404 si inactiva o no existe) | `ficha-estacion` | US-2 (#25) |
| Búsqueda de vehículos con filtros | `vehiculo` | `GET /api/vehiculos?tipo&estacionId&soloDisponibles&bateriaMin`; función pura `filtrarVehiculos` (`domain/vehiculos.ts`) | `busqueda-vehiculos` | US-3 (#26) |
| Vehículo en las respuestas | — | `{ id, tipo, estacionId, estado, bateria }`, `bateria = null` en bicis | `ficha-estacion`, `busqueda-vehiculos` | US-2, US-3 |
| Batería baja y reservabilidad | — | `reservable` y `marca` en `GET /api/vehiculos`; función pura `evaluarBateria` y `UMBRAL_BATERIA_BAJA = 20` (`domain/vehiculos.ts`) | `busqueda-vehiculos` | US-4 (#27) |
| Pantalla de estaciones y vehículos | — | Vista única `<App />` (`apps/web/src/App.tsx`) sobre `GET /api/estaciones`, `/api/estaciones/:id` y `/api/vehiculos`; sin endpoints nuevos | `pantalla-estaciones` | US-5 (#38) |
| Reserva de vehículo | `reserva` | `POST /api/vehiculos/:id/reservar` (cabecera `X-Usuario-Id`); funciones puras `dentroDeHorario`, `calcularExpiracion`, `validarReserva` (`domain/reservas.ts`) | `reserva-vehiculo` | US-6 (#43) |
| Usuarios de demo y bloqueo | `usuario` | u1–u5 en `seed(db)`; función pura `estaBloqueado(excesos, now)` (`domain/usuarios.ts`) | `reserva-vehiculo` | US-6 (#43) |
| Préstamo | `prestamo` | Tabla creada en US-6 (la usan US-7 a US-10); `estado` `EN_CURSO`/`FINALIZADO`, `excedido` 0/1 | `reserva-vehiculo` | US-6 (#43) |
| Desbloqueo de vehículo | `prestamo` | `POST /api/vehiculos/:id/desbloquear` (cabecera `X-Usuario-Id`, 201 con el préstamo `EN_CURSO`); funciones puras `validarDesbloqueo` y `generarCodigoPrestamo` (`domain/prestamos.ts`) | `desbloqueo-vehiculo` | US-7 (#44) |
| Mantenimiento de reservas | `reserva`, `vehiculo` | `POST /api/mantenimiento/ejecutar` (200 `{ reservasCaducadas }`); función pura `reservasACaducar` (`domain/reservas.ts`) | `mantenimiento-reservas` | US-8 (#45) |
| Devolución de vehículo | `prestamo`, `vehiculo` | `POST /api/prestamos/:id/devolver` (cabecera `X-Usuario-Id`, cuerpo `{ estacionId }`, 200); funciones puras `validarDevolucion` y `calcularMinutos` (`domain/prestamos.ts`) | `devolucion-vehiculo` | US-9 (#46) |
| Batería y exceso de 4 h | `prestamo`, `vehiculo` | Al devolver: `vehiculo.bateria` baja ⌊minutos/3⌋ (mín. 0, solo patinetes) y `prestamo.excedido`; el mantenimiento marca `excedido` en `EN_CURSO` > 4 h; funciones puras `bateriaTrasDevolucion`, `superaLimite`, `prestamosAExceder` (`domain/prestamos.ts`) | `devolucion-vehiculo`, `mantenimiento-reservas` | US-10 (#47) |
| Pantalla de acciones del vehículo | `prestamo` | `GET /api/prestamos/en-curso` (cabecera `X-Usuario-Id`, 200 `{ prestamo }`/`null`); UI en `apps/web/src/App.tsx`: ficha de vehículo, "Tu préstamo" con cronómetro y "Devolver en" | `pantalla-acciones-vehiculo`, `devolucion-vehiculo` | US-11 (#48) |
| Zonas | `zona` (`id`, `nombre`, `tipo` LIBRE/PROHIBIDA) | `GET /api/zonas` (sin cabecera, ordenado por id), `POST /api/zonas` (GESTOR, `{ nombre, tipo }`, 201); función pura `puedeCrearZona` (`domain/zonas.ts`) | `zonas` | US-12 (#57) |
| Devolución libre en zona | `vehiculo` (`zona_id`, estado `FUERA_DE_ESTACION`), `prestamo` (`zona_destino_id`) | `POST /api/prestamos/:id/devolver` acepta `{ estacionId }` o `{ zonaId }` (exactamente uno); funciones puras `validarDevolucionLibre` y `contarDevolucionesLibres` (`domain/prestamos.ts`); códigos `DEVOLUCION_LIBRE_NO_PERMITIDA`, `ZONA_PROHIBIDA`, `DEVOLUCION_LIBRE_BLOQUEADA` | `devolucion-vehiculo` | US-13 (#68, modifica US-9) |
| Tarifa estándar del préstamo | `prestamo` (`importe_cent`, `recargo_cent`, `bono_aplicado`, NULL hasta devolver) | `POST /api/prestamos/:id/devolver` añade `importeCent`, `recargoCent` (0) y `bonoAplicado` (null) a la respuesta; función pura `calcularImporteBase(tipo, minutos)` (`domain/tarifas.ts`) | `tarifa-prestamo` | US-19 (#60) |
| Bono | `bono` (`id`, `usuario_id`, `tipo` BASICO/PLUS, `desde`, `hasta` en YYYY-MM-DD); semilla `BON-01` (u2 PLUS 15-nov a 14-dic) y `BON-02` (u3 BASICO 1 a 30-nov) | La devolución aplica el bono vigente al día de `inicio` (Madrid) y rellena `bonoAplicado`; funciones puras `bonoVigente`, `calcularImporte` (`domain/tarifas.ts`) | `tarifa-prestamo` (modificada) | US-20 (#61) |
| Incidencias | `incidencia` (`id`, `vehiculo_id`, `usuario_id`, `tipo`, `gravedad` derivada del tipo y guardada, `descripcion`, `estado` ABIERTA/EN_REPARACION/RESUELTA, `creada_en`, `resuelta_en`); semilla `INC-01` sobre B-060 | `POST /api/vehiculos/:id/incidencias` (cabecera `X-Usuario-Id`, 201 con la incidencia); funciones puras `gravedadDeTipo`, `esDuplicada`, `superaLimiteDiario`, `validarReporte` (`domain/incidencias.ts`) | `reporte-incidencias` | US-26 (#75) |
