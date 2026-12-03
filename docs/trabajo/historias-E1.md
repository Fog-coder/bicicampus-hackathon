# Historias de E1 · Estaciones y flota

Épica de origen: E1 (`docs/epicas/E1.md`). Rol: `USUARIO` (E0).

## [US-1] Listar estaciones con su disponibilidad

Épica: E1
Como USUARIO quiero ver las estaciones del campus con sus bicis, patinetes y docks libres para saber dónde coger o dejar un vehículo.

CA1
Escenario: solo estaciones activas
  Dado los datos semilla (8 estaciones activas y ST-09 con activa = false)
  Cuando se consulta `GET /estaciones`
  Entonces la respuesta es 200 con 8 estaciones y ninguna es "ST-09"

CA2
Escenario: cifras de una estación
  Dado los datos semilla
  Cuando se consulta `GET /estaciones`
  Entonces "ST-01" tiene 10 bicisDisponibles, 4 patinetesDisponibles, 2 docksLibres y semáforo "NORMAL"

CA3
Escenario: un vehículo averiado no cuenta como disponible pero sí ocupa dock
  Dado los datos semilla, donde B-060 está AVERIADO en "ST-08" (capacidad 16)
  Cuando se consulta `GET /estaciones`
  Entonces "ST-08" tiene 4 bicisDisponibles, 2 patinetesDisponibles y 9 docksLibres

CA4
Escenario: un vehículo EN_USO no ocupa dock
  Dado una estación de capacidad 10 con 3 vehículos DISPONIBLE y 1 vehículo EN_USO que salió de ella
  Cuando se consulta `GET /estaciones`
  Entonces la estación tiene 7 docksLibres

CA5
Escenario: semáforo VACIA
  Dado una estación con capacidad 10 cuyos únicos vehículos son 2 AVERIADO y 1 RESERVADO
  Cuando se consulta `GET /estaciones`
  Entonces su semáforo es "VACIA"

CA6
Escenario: semáforo LLENA
  Dado una estación con capacidad 4 y 4 vehículos presentes, 2 de ellos DISPONIBLE
  Cuando se consulta `GET /estaciones`
  Entonces tiene 0 docksLibres y su semáforo es "LLENA"

CA7
Escenario: LLENA prevalece sobre VACIA
  Dado una estación con capacidad 2 y 2 vehículos AVERIADO (ninguno DISPONIBLE)
  Cuando se consulta `GET /estaciones`
  Entonces su semáforo es "LLENA"

CA8
Escenario: orden por nombre
  Dado los datos semilla
  Cuando se consulta `GET /estaciones`
  Entonces "Biblioteca General" aparece antes que "CPI", "CPI" antes que "ETSA", "ETSA" antes que "ETSID" y "ETSID" antes que "ETSINF"

## [US-2] Consultar la ficha de una estación

Épica: E1
Como USUARIO quiero ver el detalle de una estación con sus vehículos para elegir uno concreto.

CA1
Escenario: ficha de estación activa
  Dado los datos semilla
  Cuando se consulta `GET /estaciones/ST-08`
  Entonces la respuesta es 200 con 4 bicisDisponibles, 2 patinetesDisponibles y 9 docksLibres

CA2
Escenario: vehículos de la ficha ordenados por id
  Dado los datos semilla
  Cuando se consulta `GET /estaciones/ST-08`
  Entonces sus vehículos son B-056, B-057, B-058, B-059, B-060, P-019 y P-020 en ese orden

CA3
Escenario: estación inactiva
  Dado los datos semilla, donde "ST-09" tiene activa = false
  Cuando se consulta `GET /estaciones/ST-09`
  Entonces la respuesta es 404

## [US-3] Buscar vehículos con filtros combinables

Épica: E1
Como USUARIO quiero buscar vehículos por tipo, estación, disponibilidad y batería para encontrar el que me conviene.

CA1
Escenario: filtro por tipo
  Dado los datos semilla
  Cuando se consulta `GET /vehiculos?tipo=PATINETE`
  Entonces la respuesta es 200 con 20 vehículos, de P-001 a P-020

CA2
Escenario: filtro por batería mínima
  Dado los datos semilla
  Cuando se consulta `GET /vehiculos?tipo=PATINETE&bateriaMin=20`
  Entonces se devuelven 17 patinetes, de P-001 a P-017, y P-018, P-019 y P-020 no aparecen

CA3
Escenario: bateriaMin solo devuelve patinetes
  Dado los datos semilla
  Cuando se consulta `GET /vehiculos?tipo=BICI&bateriaMin=50`
  Entonces la respuesta es 200 con una lista vacía

CA4
Escenario: bateriaMin sin tipo
  Dado los datos semilla
  Cuando se consulta `GET /vehiculos?bateriaMin=50`
  Entonces se devuelven solo patinetes con batería >= 50, de P-001 a P-013

CA5
Escenario: filtro por estación
  Dado los datos semilla
  Cuando se consulta `GET /vehiculos?estacionId=ST-08`
  Entonces se devuelven 7 vehículos: B-056 a B-060, P-019 y P-020

CA6
Escenario: solo disponibles
  Dado los datos semilla, donde B-060 está AVERIADO
  Cuando se consulta `GET /vehiculos?estacionId=ST-08&soloDisponibles=true`
  Entonces se devuelven 6 vehículos y B-060 no aparece

CA7
Escenario: filtros combinados con Y
  Dado los datos semilla
  Cuando se consulta `GET /vehiculos?tipo=PATINETE&estacionId=ST-07&bateriaMin=19`
  Entonces se devuelve solo P-018

CA8
Escenario: vehículos de una estación inactiva
  Dado los datos semilla, donde "ST-09" tiene activa = false
  Cuando se consulta `GET /vehiculos?estacionId=ST-09`
  Entonces la respuesta es 200 con una lista vacía

CA9
Escenario: orden por id
  Dado los datos semilla
  Cuando se consulta `GET /vehiculos`
  Entonces los vehículos vienen ordenados por id

## [US-4] Identificar patinetes con batería baja

Épica: E1
Como USUARIO quiero ver qué patinetes tienen batería baja para no elegir uno que no puedo reservar.

CA1
Escenario: patinete con batería baja
  Dado los datos semilla, donde P-018 tiene batería 19 en "ST-07"
  Cuando se consulta `GET /vehiculos?tipo=PATINETE&estacionId=ST-07`
  Entonces P-018 aparece con reservable = false y la marca "batería baja"

CA2
Escenario: batería en el límite
  Dado los datos semilla, donde P-017 tiene batería 20
  Cuando se consulta `GET /vehiculos?tipo=PATINETE&estacionId=ST-06`
  Entonces P-017 aparece con reservable = true y sin la marca "batería baja"

CA3
Escenario: el patinete con batería baja se muestra aunque no sea reservable
  Dado los datos semilla, donde P-020 tiene batería 5
  Cuando se consulta `GET /vehiculos?tipo=PATINETE`
  Entonces P-020 está en la lista con reservable = false y la marca "batería baja"

## [US-5] Ver estaciones y buscar vehículos en pantalla

Épica: E1
Como USUARIO quiero una pantalla con el listado de estaciones, filtros de vehículos y acceso a la ficha de cada estación para consultar la disponibilidad del campus sin usar la API.

Solo criterios de UI (`## Wireframe orientativo` de E1). Los datos salen de las historias de API indicadas; no hay endpoints nuevos.

CA1
Escenario: lista de estaciones con cifras (datos de US-1)
  Dado los datos semilla y que `GET /estaciones` devuelve "Ágora" con 10 bicisDisponibles, 4 patinetesDisponibles, 2 docksLibres y semáforo "NORMAL"
  Cuando el usuario abre la pantalla
  Entonces ve la fila "Ágora" con 10 bicis, 4 patinetes, "Docks libres 2", el semáforo "NORMAL" y un botón "Ver"

CA2
Escenario: solo estaciones activas en la lista (datos de US-1 CA1)
  Dado los datos semilla (ST-09 "Cubos (en obras)" inactiva)
  Cuando el usuario abre la pantalla
  Entonces ve 8 filas con botón "Ver" y ninguna es "Cubos (en obras)"

CA3
Escenario: semáforo de estación (datos de US-1 CA5 a CA7)
  Dado que `GET /estaciones` devuelve una estación con semáforo "LLENA" y otra con semáforo "VACIA"
  Cuando el usuario abre la pantalla
  Entonces la primera muestra el texto "LLENA" y la segunda el texto "VACIA" junto a su indicador de color

CA4
Escenario: controles de filtro (datos de US-1 y US-3)
  Dado los datos semilla
  Cuando el usuario abre la pantalla
  Entonces ve el selector "Tipo" con las opciones "Todos", "BICI" y "PATINETE", el selector "Estación" con "Todas" y las 8 estaciones activas, el campo "Batería ≥" y la casilla "Solo disponibles"

CA5
Escenario: filtrar por tipo y batería (datos de US-3 CA2)
  Dado los datos semilla
  Cuando el usuario elige Tipo "PATINETE", escribe 20 en "Batería ≥"
  Entonces la pantalla consulta `GET /vehiculos?tipo=PATINETE&bateriaMin=20` y muestra 17 patinetes, de P-001 a P-017, sin P-018, P-019 ni P-020

CA6
Escenario: filtrar por estación y solo disponibles (datos de US-3 CA6)
  Dado los datos semilla, donde B-060 está AVERIADO en "ST-08"
  Cuando el usuario elige la estación "Acceso Camino de Vera" y marca "Solo disponibles"
  Entonces la pantalla consulta `GET /vehiculos?estacionId=ST-08&soloDisponibles=true` y muestra 6 vehículos sin B-060

CA7
Escenario: botón Ver muestra la ficha (datos de US-2 CA1 y CA2)
  Dado los datos semilla
  Cuando el usuario pulsa "Ver" en la fila "Acceso Camino de Vera"
  Entonces ve la ficha con 4 bicis, 2 patinetes y "Docks libres 9", y sus vehículos B-056, B-057, B-058, B-059, B-060, P-019 y P-020 en ese orden

CA8
Escenario: marca "batería baja" (datos de US-4 CA1 y CA2)
  Dado los datos semilla, donde P-018 tiene batería 19 y P-017 tiene batería 20
  Cuando el usuario ve los patinetes de "CPI" (P-018) y de "Área Deportiva" (P-017)
  Entonces P-018 muestra la marca "batería baja" y P-017 no la muestra

CA9
Escenario: patinete con batería baja visible aunque no reservable (datos de US-4 CA3)
  Dado los datos semilla, donde P-020 tiene batería 5
  Cuando el usuario filtra por Tipo "PATINETE" sin batería mínima
  Entonces P-020 aparece en la lista con la marca "batería baja"

CA10
Escenario: error al cargar estaciones
  Dado que `GET /estaciones` falla (error de red o respuesta distinta de 200)
  Cuando el usuario abre la pantalla
  Entonces ve el aviso "No se pudieron cargar las estaciones" y la pantalla no se rompe

Decisiones de la persona en la Puerta 1 (preguntas abiertas resueltas):
- Los filtros alimentan una lista aparte de vehículos (`GET /vehiculos` con los filtros), debajo de la lista de estaciones, con el título "Vehículos". Al abrir la pantalla se carga sin filtros. Los filtros no afectan a las filas de estaciones.
- "Batería ≥" está vacío por defecto; el 20 del wireframe es solo un ejemplo.
- El selector "Usuario: Laia" de la cabecera pertenece a otras épicas y queda fuera de esta historia.
