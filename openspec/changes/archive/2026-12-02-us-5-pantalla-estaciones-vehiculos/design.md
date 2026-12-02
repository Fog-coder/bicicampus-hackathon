# Design

## Context

Historia de UI [US-5] (épica E1). Sustituye el contenido de `<main>` de `apps/web/src/App.tsx` por la pantalla del wireframe de E1. No hay endpoints nuevos: consume las specs `estaciones-disponibilidad`, `ficha-estacion` y `busqueda-vehiculos`. Spec: `specs/pantalla-estaciones/spec.md`.

## Decisions

- Decisiones de la persona (Puerta 1): los filtros alimentan una lista aparte "Vehículos" bajo la de estaciones; al abrir se carga sin filtros; "Batería ≥" vacío por defecto; el selector "Usuario" de la cabecera queda fuera (se deja tal como está en `App.tsx`).
- La ficha se muestra en una sección bajo las listas (no hay router): estado local `estacionSeleccionada`.
- La marca solo existe en `GET /api/vehiculos`; la ficha no la muestra.

## Interfaz y datos de prueba

### Componente y ruta de vista

`<App />` (`apps/web/src/App.tsx`), sin router. Los tests hacen `render(<App />)` con `fetch` global mockeado (`vi.stubGlobal('fetch', ...)`); no tocan la BD.

### Elementos visibles y accesibles

| Elemento | Marcado | Cómo lo localiza el test |
|---|---|---|
| Título | `<h1>BiciCampus</h1>` | `getByRole('heading', {name:'BiciCampus'})` |
| Selector Tipo | `<label>Tipo <select>` con opciones "Todos" (value ""), "BICI", "PATINETE" | `getByLabelText('Tipo')` |
| Selector Estación | `<label>Estación <select>` con "Todas" (value "") y una `<option value={id}>{nombre}</option>` por estación, en el orden de la API | `getByLabelText('Estación')` |
| Batería ≥ | `<label>Batería ≥ <input type="number" min=0 max=100>`, vacío por defecto | `getByLabelText('Batería ≥')` |
| Solo disponibles | `<label><input type="checkbox"> Solo disponibles</label>` | `getByLabelText('Solo disponibles')` |
| Lista de estaciones | `<ul aria-label="Estaciones">` con un `<li>` por estación | `getByRole('list', {name:'Estaciones'})` |
| Fila de estación | `<li>` con `<span>{nombre}</span>`, `<span>Bicis {n}</span>`, `<span>Patinetes {n}</span>`, `<span>Docks libres {n}</span>`, `<span>{semaforo}</span>`, `<span data-testid="semaforo-indicador" data-semaforo="{semaforo}" aria-hidden="true">●</span>` y `<button>Ver</button>` (sin `aria-label`: el nombre accesible es "Ver") | fila: `getAllByRole('listitem')` filtrada por `within(li).getByText(nombre)`; botón: `within(fila).getByRole('button', {name:'Ver'})` |
| Título vehículos | `<h2>Vehículos</h2>` | `getByRole('heading', {name:'Vehículos'})` |
| Lista de vehículos | `<ul aria-label="Lista de vehículos">` con un `<li>` por vehículo | `getByRole('list', {name:'Lista de vehículos'})` |
| Fila de vehículo | `<li>` con `<span>{id}</span>` (solo el id, para `getByText('P-018')`), `<span>{tipo}</span>`, `<span>{estado}</span>`, en patinetes `<span>Batería {bateria} %</span>` y, si `marca` no es `null`, `<span>batería baja</span>` | `within(lista).getAllByRole('listitem')`; fila por `within(li).getByText(id)` |
| Ficha | `<section aria-label="Ficha de estación">` solo tras pulsar "Ver"; contiene `<h2>Ficha: {nombre}</h2>`, `<span>Bicis {n}</span>`, `<span>Patinetes {n}</span>`, `<span>Docks libres {n}</span>` y `<ul aria-label="Vehículos de la ficha">` con `<li><span>{id}</span> ...</li>` por vehículo, en el orden recibido (sin marca) | `getByRole('region', {name:'Ficha de estación'})`; antes de pulsar, `queryByRole(...)` es `null` |

Formato: no hay importes en esta pantalla. Textos exactos en castellano con las mayúsculas indicadas ("batería baja" en minúsculas, "Docks libres", "Solo disponibles"). Como los ids B-056… aparecen tanto en "Lista de vehículos" como en la ficha, los tests siempre acotan con `within(lista)` o `within(ficha)`.

### Errores de negocio

Errores de negocio (422/404): ninguno se muestra; la UI solo ofrece valores válidos (el campo numérico lleva `min=0 max=100`) y quedan fuera de alcance.

Error de carga de estaciones (CA10): si `fetch('/api/estaciones')` rechaza o devuelve `ok: false` (no 200), se renderiza `<p role="alert">No se pudieron cargar las estaciones</p>`, texto exacto, sin `code`. La promesa se captura (`try/catch` o `.catch`): no hay rechazo no capturado. El resto de la pantalla sigue visible: `<h1>`, selector de usuario, filtros (el selector "Estación" solo con "Todas"), título "Vehículos" y su lista; la lista "Estaciones" queda sin filas y sin botones "Ver". Igualmente, un fallo de `GET /api/vehiculos` o de `GET /api/estaciones/:id` se captura sin romper la pantalla, dejando la lista vacía o sin ficha, sin mensaje (sin CA). Esto cubre `App.test.tsx`, que monta `<App />` sin simular `fetch`: en Node, `fetch('/api/...')` rechaza y no debe romper `npm test`.

Mocks de CA10 (el test comprueba ambos casos):
- Rechazo: `vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))`.
- No 200: `fetch` devuelve `{ ok: false, status: 500, json: async () => ({}) }` para `/api/estaciones` (para `/api/vehiculos`, el mock normal de la semilla).
Se espera con `findByRole('alert')`.

### Peticiones `fetch`

| Cuándo | Petición | Respuesta |
|---|---|---|
| Al montar | `GET /api/estaciones` | 200, array de estaciones |
| Al montar | `GET /api/vehiculos` (sin `?`) | 200, array de vehículos |
| Al cambiar un filtro | `GET /api/vehiculos?<filtros>` con orden `tipo`, `estacionId`, `soloDisponibles=true`, `bateriaMin`; los valores por defecto se omiten | 200, array |
| Al pulsar "Ver" | `GET /api/estaciones/<id>` | 200, objeto ficha |

Se llama con `fetch(url)` (un solo argumento, URL como string), de modo que `fetchMock.mock.calls.at(-1)[0]` es la URL. Tras teclear "20" en "Batería ≥" la última llamada es `...bateriaMin=20`. El test espera con `findBy*`/`waitFor` la actualización de la lista.

### Mock de `fetch` (datos de partida)

El test instala un mock que responde `{ ok: true, status: 200, json: async () => cuerpo }` según la URL exacta. Estaciones de la semilla (E1), en el orden de la API (nombre, sin tildes ni mayúsculas):

```json
[
 {"id":"ST-08","nombre":"Acceso Camino de Vera","capacidad":16,"bicisDisponibles":4,"patinetesDisponibles":2,"docksLibres":9,"semaforo":"NORMAL"},
 {"id":"ST-01","nombre":"Ágora","capacidad":16,"bicisDisponibles":10,"patinetesDisponibles":4,"docksLibres":2,"semaforo":"NORMAL"},
 {"id":"ST-06","nombre":"Área Deportiva","capacidad":16,"bicisDisponibles":10,"patinetesDisponibles":3,"docksLibres":3,"semaforo":"NORMAL"},
 {"id":"ST-02","nombre":"Biblioteca General","capacidad":14,"bicisDisponibles":8,"patinetesDisponibles":3,"docksLibres":3,"semaforo":"NORMAL"},
 {"id":"ST-07","nombre":"CPI","capacidad":12,"bicisDisponibles":5,"patinetesDisponibles":1,"docksLibres":6,"semaforo":"NORMAL"},
 {"id":"ST-05","nombre":"ETSA","capacidad":12,"bicisDisponibles":6,"patinetesDisponibles":2,"docksLibres":4,"semaforo":"NORMAL"},
 {"id":"ST-04","nombre":"ETSID","capacidad":12,"bicisDisponibles":7,"patinetesDisponibles":2,"docksLibres":3,"semaforo":"NORMAL"},
 {"id":"ST-03","nombre":"ETSINF","capacidad":14,"bicisDisponibles":9,"patinetesDisponibles":3,"docksLibres":2,"semaforo":"NORMAL"}
]
```

CA3 usa en su lugar dos estaciones: `{"id":"ST-T1","nombre":"Estación Llena","capacidad":4,"bicisDisponibles":2,"patinetesDisponibles":0,"docksLibres":0,"semaforo":"LLENA"}` y `{"id":"ST-T2","nombre":"Estación Vacía","capacidad":10,"bicisDisponibles":0,"patinetesDisponibles":0,"docksLibres":7,"semaforo":"VACIA"}`.

Vehículos: la semilla de E1 (80 vehículos, B-001…B-060 y P-001…P-020, todos `DISPONIBLE` salvo B-060 `AVERIADO`; estaciones por rango de ids según la tabla de E1; batería de P-001…P-016 = `100 − 4·(n−1)`, P-017 = 20, P-018 = 19, P-019 = 10, P-020 = 5). Cada elemento: `{ id, tipo, estacionId, estado, bateria, reservable, marca }`; bicis con `bateria: null, reservable: true, marca: null`; patinetes con `reservable = bateria >= 20` y `marca = bateria < 20 ? "batería baja" : null`. Ejemplo:

```json
{ "id": "P-018", "tipo": "PATINETE", "estacionId": "ST-07", "estado": "DISPONIBLE", "bateria": 19, "reservable": false, "marca": "batería baja" }
```

Respuestas por URL (el mock aplica a la semilla el filtro de la spec `busqueda-vehiculos`, o devuelve estas listas):

| URL | Resultado |
|---|---|
| `/api/vehiculos` | 80 vehículos, orden por id |
| `/api/vehiculos?tipo=PATINETE&bateriaMin=20` | P-001…P-017 (CA5) |
| `/api/vehiculos?estacionId=ST-08&soloDisponibles=true` | B-056, B-057, B-058, B-059, P-019, P-020 (CA6) |
| `/api/vehiculos?tipo=PATINETE&estacionId=ST-07` | P-018 (CA8) |
| `/api/vehiculos?tipo=PATINETE&estacionId=ST-06` | P-015, P-016, P-017 (CA8) |
| `/api/vehiculos?tipo=PATINETE` | P-001…P-020 (CA9) |

Ficha (CA7), `GET /api/estaciones/ST-08`:

```json
{"id":"ST-08","nombre":"Acceso Camino de Vera","capacidad":16,"bicisDisponibles":4,"patinetesDisponibles":2,"docksLibres":9,"semaforo":"NORMAL",
 "vehiculos":[
  {"id":"B-056","tipo":"BICI","estacionId":"ST-08","estado":"DISPONIBLE","bateria":null},
  {"id":"B-057","tipo":"BICI","estacionId":"ST-08","estado":"DISPONIBLE","bateria":null},
  {"id":"B-058","tipo":"BICI","estacionId":"ST-08","estado":"DISPONIBLE","bateria":null},
  {"id":"B-059","tipo":"BICI","estacionId":"ST-08","estado":"DISPONIBLE","bateria":null},
  {"id":"B-060","tipo":"BICI","estacionId":"ST-08","estado":"AVERIADO","bateria":null},
  {"id":"P-019","tipo":"PATINETE","estacionId":"ST-08","estado":"DISPONIBLE","bateria":10},
  {"id":"P-020","tipo":"PATINETE","estacionId":"ST-08","estado":"DISPONIBLE","bateria":5}]}
```

Un mock que reciba una URL no prevista debe lanzar error (así el test falla si la pantalla pide otra URL).

### Interacciones por escenario

| Escenario | Acciones (`@testing-library/user-event`) |
|---|---|
| CA1-CA4 | `render(<App />)` y esperar a que aparezca la lista "Estaciones" |
| CA10 | `render(<App />)` con el mock de rechazo (y luego con el de `ok: false`); `findByRole('alert')` |
| CA5 | `selectOptions(Tipo, 'PATINETE')`; `type(Batería ≥, '20')` |
| CA6 | `selectOptions(Estación, 'Acceso Camino de Vera')`; `click(Solo disponibles)` |
| CA7 | `click` del botón "Ver" dentro de la fila "Acceso Camino de Vera" |
| CA8 | `selectOptions(Tipo,'PATINETE')`; `selectOptions(Estación,'CPI')`; luego `selectOptions(Estación,'Área Deportiva')` |
| CA9 | `selectOptions(Tipo,'PATINETE')` |

## Preguntas resueltas

Sin preguntas abiertas. Las decisiones de la Puerta 1 están arriba. Pendiente de confirmar por el DEV (no bloquea): el orden de las filas de estaciones es el de la API (primero "Acceso Camino de Vera"), aunque el wireframe muestra "Ágora" primero; es solo orientativo.
