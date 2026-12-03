# Decisiones

Formato: `- AAAA-MM-DD · <decisión> — <motivo> (<enlace>)`

## Arquitectura

- 2026-12-02 · La base técnica (monorepo, `createApp`, errores, tests de humo) se hace como change de OpenSpec `bootstrap-monorepo`, sin `/ciclo` — no sale de ninguna historia (`openspec/changes/archive/2026-12-02-bootstrap-monorepo/`)
- 2026-12-02 · La app se crea con `createApp(db, now)`: base y reloj inyectados; los tests usan `openDb(':memory:')`, `seed(db)` y un reloj fijo — las épicas fijan la hora y el estado semilla en sus escenarios (PR #23)
- 2026-12-02 · Cada historia monta su router en `createApp` con `app.use('/api', xRouter(db, now))`; la hora sale siempre de `now()` — así los tests controlan el tiempo (skill `implement-api`)
- 2026-12-02 · Datos semilla en `seed(db)`, idempotente (`INSERT OR IGNORE`); tablas con `CREATE TABLE IF NOT EXISTS`, sin migraciones — proyecto de 3 días con datos de demo (`openspec/specs/api-base/`)
- 2026-12-02 · Validación de entrada sin código definido en la épica → 422 `VALIDATION_ERROR` — si la épica fija otro, manda la épica (design de `bootstrap-monorepo`)

## Proceso SDD

- 2026-12-02 · Specs en OpenSpec, un change por historia (`openspec/changes/us-<n>-<slug>/`), archivado en la rama de la historia antes de abrir la PR — así `openspec/specs/` se actualiza al fusionar (skill `open-pr`)
- 2026-12-02 · code-reviewer revisa los tests contra la spec antes de que exista código — evita tests y código mal de la misma forma con todo en verde (`docs/evidencias/sistema-agentes.md`)
- 2026-12-02 · Los hallazgos de revisión viajan como fichero en `docs/trabajo/revisiones/` — no cargan el contexto del orquestador y dejan las vueltas contadas
- 2026-12-02 · Un CR lo lanza una sola persona con `/ciclo CRn`; las specs que modifican una historia las aprueba quien la hizo — una medición de coste y una sección de evidencia por CR

- 2026-12-02 · La UI se testea con Vitest + `@testing-library/react` en `apps/web/src/test/` y no con Playwright dentro de `/ciclo` — el CI es inmutable (`npm ci`, `build`, `test`) y Playwright exigiría navegadores y workflow nuevo; jsdom con `fetch` mockeado es determinista, rápido y sin coste extra de presupuesto (skills `write-tests` e `implement-web`)

## Contrato de la API (E1)

- 2026-12-02 · `GET /api/estaciones/:id` responde 404 sin cuerpo para una estación inactiva o inexistente — la épica solo pide 404; el test contrasta con una estación activa por la misma ruta (PR #31)
- 2026-12-02 · Parámetros de búsqueda inválidos → 422 `VALIDATION_ERROR` — E1 no define código (PR #33)
- 2026-12-02 · R6 (`reservable`, marca "batería baja") se añade en US-4 con `modify-spec` sobre `busqueda-vehiculos`; los tests de vehículos comparan con `toMatchObject` para que añadir campos no los rompa (PR #33)
- 2026-12-02 · Si un escenario necesita datos que la semilla no tiene, el test inserta filas extra descritas en el design (p. ej. B-901 en la estación inactiva ST-09) — sin ellas el test pasaría sin código (PR #33)
- 2026-12-02 · Vehículo con batería < 20: `reservable = false`, `marca = "batería baja"`; bicis `reservable = true`, `marca = null`. `reservable` es literal de E1 R6, `marca` es nuestra — puerta 2 de US-4
- 2026-12-02 · `reservable` solo depende de la batería; E2 lo ampliará con el estado (AVERIADO, RESERVADO, EN_USO) con `modify-spec` — R6 solo habla de batería (puerta 2 de US-4)
- 2026-12-02 · La ficha de estación no muestra `reservable` ni `marca` en E1 — ningún CA de US-4 lo pide (puerta 2 de US-4)

## Modelos

- 2026-12-02 · code-reviewer pasa de Sonnet a Haiku — ahorro de presupuesto; la revisión es acotada y la spec y los tests ya están aprobados o revisados (PR de `fix/publicar-historias`)

## Git

- 2026-12-02 · Cada épica se trabaja en su rama (`e1-estaciones-flota`): las PR de historia van contra ella y la épica entera pasa a `develop`/`main` al terminar — `/ciclo` la usa como rama base si existe

- 2026-12-02 · Rama `develop` como base temporal mientras GitHub Actions no funciona; `/ciclo` y `open-pr` la usan si existe — hay que pasarla a `main` con CI en cuanto vuelva y borrarla
- 2026-12-02 · US-5 (Puerta 1): los filtros de la pantalla alimentan una lista aparte «Vehículos» (`GET /api/vehiculos` con los filtros) bajo la lista de estaciones, sin filtros al abrir; no afectan a las filas de estaciones — el wireframe no lo definía y no hay endpoint nuevo
- 2026-12-02 · US-5 (Puerta 1): «Batería ≥» vacío por defecto; el 20 del wireframe es solo un ejemplo — con 20 por defecto «Tipo = Todos» ocultaría las bicis (R5)
- 2026-12-02 · US-5 (Puerta 2): añadido CA10 — si `GET /api/estaciones` falla (red o no 200) se muestra `<p role="alert">No se pudieron cargar las estaciones</p>` y la pantalla no se rompe; motivo: `App.test.tsx` monta `<App />` sin simular `fetch` y un rechazo no capturado hace fallar `npm test`
- 2026-12-02 · US-5 (Puerta 2): los fallos de `GET /api/vehiculos` y `GET /api/estaciones/:id` se capturan en silencio (sin mensaje ni CA), por el mismo motivo: en Node el `fetch` con ruta relativa rechaza en cada llamada y la carga inicial de vehículos haría fallar `npm test`
- 2026-12-03 · US-6 (Puerta 2): servicio de reservas en [07:00, 22:00): a las 22:00 exactas se rechaza con `FUERA_DE_SERVICIO` (la épica decía «de 07:00 a 22:00» sin precisar); añadido CA15 — issue #43
- 2026-12-03 · US-6 (Puerta 2): el usuario de demo se identifica con la cabecera `X-Usuario-Id` (u1–u5), sin login; la UI de US-11 la enviará desde el selector
- 2026-12-03 · US-6 (Puerta 2): R3 no guarda estado de bloqueo; se calcula desde `prestamo` con `estaBloqueado` (E3 R5) y los tests lo simulan con dos préstamos `excedido` de u3; E3 reutiliza la función
- 2026-12-03 · US-6 (Puerta 2): modelo compartido US-6..US-10 (`usuario`, `reserva`, `prestamo`; fechas ISO UTC) y todos los errores de reserva con HTTP 409
- 2026-12-03 · US-6 (código): cabecera ausente o usuario desconocido → 422 `VALIDATION_ERROR`; vehículo inexistente → 404 `NOT_FOUND` con `{ code, message }`; no están en la spec ni tienen CA (aceptado por code-reviewer) — #49
- 2026-12-03 · US-7 (Puerta 2): `RESERVA_CADUCADA` al desbloquear cubre dos casos: reserva ACTIVA vencida (`now >= expiraEn`) y última reserva del vehículo CADUCADA del propio usuario (opción b acotada); deja de aplicarse si otra persona reserva o usa el vehículo (préstamo con `inicio >= expiraEn`) o el usuario reserva de nuevo — #44
- 2026-12-03 · US-7 (Puerta 2): un desbloqueo rechazado no escribe nada; con éxito el vehículo pasa a `EN_USO` con `estacion_id = NULL` (E1) y la reserva propia a `CONSUMIDA`; el código `BC-XXXX` se reintenta hasta 10 veces ante colisión — #44
- 2026-12-03 · US-7 (Puerta 2): añadido CA17 (préstamo de otra persona tras la caducidad, observable sin esperar a US-9); US-9 debe fijar `estacion_id` al devolver, y agotar los 10 intentos del código (500) queda fuera de alcance
- 2026-12-03 · US-8 (Puerta 2): el mantenimiento se dispara con el endpoint `POST /api/mantenimiento/ejecutar` (sin `X-Usuario-Id` ni cuerpo), responde `200 { reservasCaducadas: [ids] }`; el marcado `excedido` de préstamos de más de 4 h (E2 R12) queda fuera de US-8 y debe asignarse a otra historia — #45
- 2026-12-03 · US-9 (Puerta 2): aprobada sin cambios; ratifica `POST /api/prestamos/:id/devolver` (`:id` = id del préstamo), errores de negocio 409 y entrada inválida 422 `VALIDATION_ERROR`, orden cuerpo → R7 → R8 → R9 sin escribir nada si se rechaza, y `estacion_id` restablecido al devolver; préstamo inexistente o no `EN_CURSO` → 404 `NOT_FOUND` (sin CA propio, anotado por si se quiere 409 para `FINALIZADO`) — #46
- 2026-12-03 · US-10 (Puerta 2): aprobada sin cambios; ratifica R11 con `minutos` ya redondeados hacia arriba (⌊minutos/3⌋ de batería, solo patinetes), "supera 4 h" = `minutos > 240`, `POST /api/mantenimiento/ejecutar` conserva su respuesta `{ reservasCaducadas }` y marca `excedido = 1` solo en préstamos `EN_CURSO` sin finalizarlos — #47
- 2026-12-03 · US-11 (Puerta 2): pregunta abierta de CA5 resuelta con la opción a: nuevo `GET /api/prestamos/en-curso` (200 `{ prestamo }` o `{ prestamo: null }`; 422 `VALIDATION_ERROR` sin cabecera o con usuario desconocido), excepción consciente a "no hay endpoints nuevos"; el change cubre API y UI — #48
- 2026-12-03 · US-11 (Puerta 2): ratificadas las decisiones de diseño de la UI: botón "Ficha" por fila, selector "Usuario de demo" u1–u5 (u1 por defecto, envía `X-Usuario-Id`), "Devolver en" con la primera estación preseleccionada, texto propio solo para `BATERIA_INSUFICIENTE` y `<message> (<code>)` para el resto, título de ficha de bici sin `· batería <n> %` (`B-001 · Bici · Ágora`) — #48
- 2026-12-03 · CR1 (Puerta 1): rutas `POST /api/zonas` y `GET /api/zonas` con `X-Usuario-Id` como en reservas y devoluciones; `recoger` solo para `FUERA_DE_ESTACION` (otro estado → 409 `VEHICULO_NO_DISPONIBLE`); las 3 devoluciones libres en 7 días se cuentan en ventana móvil de 7×24 h hasta `now` sobre préstamos FINALIZADOS con zona; US-16 (#58) se publica pero se aplaza hasta que E3 R1 esté en main antes de las 16:30 — #57, #58, #59
- 2026-12-03 · US-12 (Puerta 2): el id de una zona nueva es `Z-<NN>` correlativo y CA2 exige `Z-04` sobre la semilla; GET sin cabecera y ordenado por id; primero el rol (409) y después el cuerpo (422); 422 `VALIDATION_ERROR` para nombre vacío, cabecera ausente o usuario desconocido (CA5, como US-6) — #57
- 2026-12-03 · US-13 (Puerta 2): `{ zonaId }` de una zona inexistente → 422 `VALIDATION_ERROR` (ZONA_PROHIBIDA es solo para zonas de tipo PROHIBIDA; el CR no define código), CA12; `estacionId` y `zonaId` a la vez → 422 `VALIDATION_ERROR` (exactamente uno de los dos), CA13; ratificado: 200 con `estacionDestinoId = null` sin `zonaDestinoId`, ventana estricta < 168 h, CA10 indirecto y `[US-9] CA10` regenerado como `[US-13] CA11` — #68
- 2026-12-03 · E3 (Puerta 1): las historias de E3 se numeran US-19 a US-25 (#60–#66) porque US-12, US-16 y US-17 ya existían en CR1 (#57–#59); no se tocan los issues de CR1 — #60–#66
- 2026-12-03 · US-19 (Puerta 2): el historial de "Mi cuenta" con el importe (antes CA6 de US-19) pasa a US-25 como CA7, con fecha de devolución en Madrid formato `lun 23/11`; US-19 queda solo API; `GET /api/prestamos/en-curso` no lleva campos de importe — #60, #66
- 2026-12-03 · US-14 (Puerta 2): CA3 y CA4 (reservar/desbloquear un patinete FUERA_DE_ESTACION → 409 `VEHICULO_NO_DISPONIBLE`) se aceptan como tests de regresión que pasan sin código (opción a): el código ya rechazaba todo estado ≠ DISPONIBLE y protegen la regla C4; CA1 y CA2 sí deben fallar antes del código; único cambio de código en `calcularDisponibilidad` — #69
- 2026-12-03 · US-20 (Puerta 2): con `BONO_BASICO` vigente y patinete, `bonoAplicado` = `"BASICO"` (el bono vigente se registra siempre; `importeCent` no cambia); el bono se busca por día natural de `inicio` en Europe/Madrid, sin columna nueva en `prestamo` — #61
- 2026-12-03 · US-21 (Puerta 2): el CA4 (UI "Hoy has pagado 5,00 € de 6,00 € (tope diario)") pasa a US-25 como CA8; el CA3 de la historia se corrige a inicio 23:24 (de 23:50 a 00:10 eran 20 min, no 46); lo pagado hoy son las tarifas `importe_cent` de FINALIZADOS con `fin` en el día natural de Madrid de la devolución (sin recargo) y el tope se aplica después del bono — #62, #66
- 2026-12-03 · E4 (Puerta 1): historias US-26 a US-32 (#75–#81) aprobadas sin cambios; las preguntas abiertas (UI de reporte y de "Resolver", estado de la reserva anulada, ruta del cambio de estado, orden de R1–R4, ventana de 7 días, denominador 0, "Área Deportiva" frente a "Deportes") se resuelven en la spec de cada historia — #75–#81
- 2026-12-03 · US-26 (Puerta 2): `POST /api/vehiculos/:id/incidencias` con `X-Usuario-Id`; 422 para `DESCRIPCION_INVALIDA`, `TIPO_NO_APLICABLE` y `VALIDATION_ERROR`, 409 para `INCIDENCIA_DUPLICADA` y `LIMITE_INCIDENCIAS`; orden cabecera → usuario → vehículo (404) → tipo → R1 → R2 → R3 → R4; `EN_REPARACION` cuenta como "sin resolver" en R3; R4 cuenta en cualquier estado por día natural de Madrid; R1 mide el texto sin recortar; la semilla `INC-01` es del 29-nov 09:00Z (la hora la eligió el equipo); US-26 solo hace el `INSERT` (sin tocar vehículo, reserva ni préstamo, que es de US-27/US-28) — #75
- 2026-12-03 · US-15 (Puerta 2): añadido CA5 — un vehículo FUERA_DE_ESTACION sale en el catálogo con `reservable = false` aunque su batería permita reservar (P-017 con batería 20 en Z-01), con la marca de batería baja según US-4 (batería 20 → `marca = null`); el efecto sobre `reservable` deja de estar fuera de alcance de `busqueda-vehiculos` — #70
- 2026-12-03 · US-22 (Puerta 2): el CA2 de la historia se reescribe (opción A): préstamo previo `excedido` con `importeCent` 300 y `recargoCent` 500, y un patinete de 10 min da 200/0/200, de modo que distingue si el recargo cuenta para el tope; el recargo es fijo 500 con `excedido` y `totalCent` = `importeCent` + `recargoCent` (derivado, no se guarda) — #63
- 2026-12-03 · US-17 (Puerta 2): aprobada manteniendo CA7 (orden de validación: cuerpo 422 antes que el rol y rol → vehículo → estación → dock en `validarRecogida`); el resto de preguntas abiertas se aceptó por defecto al decir "sigue" (cuerpo del 200 `{ id, tipo, estacionId, estado: "DISPONIBLE", bateria, zonaId: null }`; vehículo/estación inexistentes y cabecera ausente implementados sin CA; 422 de cabecera antes que el cuerpo) — #59
- 2026-12-03 · US-27 (Puerta 2): la reserva anulada por una incidencia GRAVE pasa a `CADUCADA` (sin estado `ANULADA`, para no cambiar el enum de E2 ni el `CHECK` de `schema.sql`; tras reparar, el titular recibiría `RESERVA_CADUCADA`); INSERT de incidencia + UPDATE de vehículo + UPDATE de reserva en una sola transacción; al devolver, el vehículo queda `AVERIADO` con cualquier GRAVE sin resolver, de cualquier usuario; la devolución libre en zona y la grave sobre `FUERA_DE_ESTACION` quedan sin resolver y deben decidirse antes de US-31 — #76
- 2026-12-03 · US-23 (Puerta 2): el CA5 (UI, aviso de exceso en "Mi cuenta") pasa a US-25 como CA9 (US-25 debe exponer el nº de excesos de los últimos 30 días); el CA2 (bloqueo impide desbloquear) se acepta como regresión que pasa sin código (lo cubren US-7 CA7 y US-6 CA7); `estaBloqueado` delega en `calcularBloqueo` y bloquea ya en el instante exacto del segundo exceso (`>= 0`) — #64, #66
