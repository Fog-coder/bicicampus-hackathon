# estaciones-disponibilidad Specification

## Purpose

TBD - created by archiving change us-1-listar-estaciones. Update Purpose after archive.

## Requirements

### Requirement: Listar solo estaciones activas

`GET /estaciones` (montado bajo el prefijo `/api`, ver api-base) DEBE responder 200 con un array que contiene únicamente las estaciones con `activa = true`; las estaciones con `activa = false` y sus vehículos no aparecen. (Origen: E1 R1, [US-1])

#### Scenario: [US-1] CA1 solo estaciones activas

- **GIVEN** los datos semilla (8 estaciones activas y ST-09 con `activa = false`)
- **WHEN** se consulta `GET /estaciones`
- **THEN** la respuesta es 200 con 8 estaciones y ninguna tiene id "ST-09"

### Requirement: Disponibilidad por tipo

`bicisDisponibles` y `patinetesDisponibles` DEBEN contar solo los vehículos de ese tipo, con `estacionId` igual a la estación y `estado = DISPONIBLE`; un vehículo `FUERA_DE_ESTACION` nunca cuenta como disponible. Cada elemento de la lista DEBE incluir `id`, `nombre`, `capacidad`, `bicisDisponibles`, `patinetesDisponibles`, `docksLibres` (enteros) y `semaforo` (`"VACIA"`, `"LLENA"` o `"NORMAL"`). (Origen: E1 R3 y diccionario de datos, CR1 C4, [US-1], [US-14])

#### Scenario: [US-1] CA2 cifras de una estación

- **GIVEN** los datos semilla
- **WHEN** se consulta `GET /estaciones`
- **THEN** "ST-01" tiene `bicisDisponibles` = 10, `patinetesDisponibles` = 4, `docksLibres` = 2 y `semaforo` = "NORMAL"

#### Scenario: [US-14] CA2 un patinete fuera de estación no cuenta como disponible

- **GIVEN** los datos semilla y, tras `seed(db)`, `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', zona_id = 'Z-01' WHERE id = 'P-017'` (P-017 sigue con `estacion_id = 'ST-06'`; el filtro no debe depender de que `estacion_id` sea `NULL`)
- **WHEN** se consulta `GET /estaciones`
- **THEN** "ST-06" tiene `patinetesDisponibles` = 2 (antes 3) y `docksLibres` = 4 (antes 3); y la suma de `patinetesDisponibles` de las 8 estaciones es 19

### Requirement: Docks libres

`docksLibres` DEBE ser `capacidad` menos el número de vehículos presentes en la estación. Están presentes los vehículos con `estado` `DISPONIBLE`, `RESERVADO` o `AVERIADO`; los `EN_USO` y los `FUERA_DE_ESTACION` no (ya no están en el dock). (Origen: E1 R2, CR1 C4, [US-1], [US-14])

Contrato de datos y función de dominio (aplica a CA4-CA7 y [US-14] CA1-CA2). El sistema DEBE calcular las cifras de cada estación con la función pura `calcularDisponibilidad` en `apps/api/src/domain/estaciones.ts`, sin acceso a BD ni reloj (la regla no depende del tiempo):

```ts
export type TipoVehiculo = 'BICI' | 'PATINETE';
export type EstadoVehiculo = 'DISPONIBLE' | 'RESERVADO' | 'EN_USO' | 'AVERIADO' | 'FUERA_DE_ESTACION';
export type Semaforo = 'VACIA' | 'LLENA' | 'NORMAL';
export function calcularDisponibilidad(
  capacidad: number,
  vehiculos: ReadonlyArray<{ tipo: TipoVehiculo; estado: EstadoVehiculo }>,
): { bicisDisponibles: number; patinetesDisponibles: number; docksLibres: number; semaforo: Semaforo };
```

`vehiculos` son los vehículos asociados a la estación; la función ignora los `EN_USO` y los `FUERA_DE_ESTACION` al contar presentes. El esquema SQLite (`apps/api/src/schema.sql`, `CREATE TABLE IF NOT EXISTS`) DEBE ser:

```sql
estacion(id TEXT PRIMARY KEY, nombre TEXT NOT NULL, capacidad INTEGER NOT NULL CHECK (capacidad > 0),
         activa INTEGER NOT NULL CHECK (activa IN (0,1)))
vehiculo(id TEXT PRIMARY KEY, tipo TEXT NOT NULL CHECK (tipo IN ('BICI','PATINETE')),
         estacion_id TEXT REFERENCES estacion(id),
         estado TEXT NOT NULL CHECK (estado IN ('DISPONIBLE','RESERVADO','EN_USO','AVERIADO','FUERA_DE_ESTACION')),
         bateria INTEGER CHECK (bateria IS NULL OR bateria BETWEEN 0 AND 100),
         zona_id TEXT REFERENCES zona(id))
```

`seed(db)` DEBE cargar los datos semilla de E1 (idempotente, `INSERT OR IGNORE`). Los escenarios CA4-CA7 y [US-14] CA1 se comprueban llamando a `calcularDisponibilidad` con la capacidad y la lista de vehículos del GIVEN (ids y batería irrelevantes). Opcionalmente, el test de integración los reproduce insertando en `estacion`/`vehiculo` filas con ids nuevos (p. ej. `ST-T1`) sobre `openDb(':memory:')` y consultando `GET /api/estaciones`; un `EN_USO` se inserta con `estacion_id = NULL` y no cuenta. (Origen: CLAUDE.md, dominio puro; E1 diccionario de datos, [US-1])

#### Scenario: [US-1] CA3 un vehículo averiado no cuenta como disponible pero sí ocupa dock

- **GIVEN** los datos semilla, donde B-060 está `AVERIADO` en "ST-08" (capacidad 16)
- **WHEN** se consulta `GET /estaciones`
- **THEN** "ST-08" tiene `bicisDisponibles` = 4, `patinetesDisponibles` = 2 y `docksLibres` = 9

#### Scenario: [US-1] CA4 un vehículo EN_USO no ocupa dock

- **GIVEN** una estación de capacidad 10 con 3 vehículos `DISPONIBLE` y 1 vehículo `EN_USO` que salió de ella
- **WHEN** se calcula `calcularDisponibilidad(10, vehiculos)`
- **THEN** el resultado tiene `docksLibres` = 7

#### Scenario: [US-14] CA1 un patinete fuera de estación no ocupa dock

- **GIVEN** una estación de capacidad 10 con 3 vehículos `DISPONIBLE` (p. ej. 3 `BICI`) y 1 `PATINETE` `FUERA_DE_ESTACION` (P-017)
- **WHEN** se calcula `calcularDisponibilidad(10, vehiculos)`
- **THEN** el resultado tiene `docksLibres` = 7, `bicisDisponibles` = 3 y `patinetesDisponibles` = 0

### Requirement: Semáforo de estación

`semaforo` DEBE calcularse con este orden de precedencia: `LLENA` si `docksLibres = 0`; si no, `VACIA` si `bicisDisponibles + patinetesDisponibles = 0`; si no, `NORMAL`. Por tanto, si se cumplen las dos condiciones, el resultado es `LLENA`. (Origen: E1 R4, [US-1])

#### Scenario: [US-1] CA5 semáforo VACIA

- **GIVEN** una estación con capacidad 10 cuyos únicos vehículos son 2 `AVERIADO` y 1 `RESERVADO`
- **WHEN** se calcula `calcularDisponibilidad(capacidad, vehiculos)` con los datos del GIVEN
- **THEN** el resultado tiene `semaforo` = "VACIA"

#### Scenario: [US-1] CA6 semáforo LLENA

- **GIVEN** una estación con capacidad 4 y 4 vehículos presentes, 2 de ellos `DISPONIBLE`
- **WHEN** se calcula `calcularDisponibilidad(capacidad, vehiculos)` con los datos del GIVEN
- **THEN** el resultado tiene `docksLibres` = 0 y su `semaforo` es "LLENA"

#### Scenario: [US-1] CA7 LLENA prevalece sobre VACIA

- **GIVEN** una estación con capacidad 2 y 2 vehículos `AVERIADO` (ninguno `DISPONIBLE`)
- **WHEN** se calcula `calcularDisponibilidad(capacidad, vehiculos)` con los datos del GIVEN
- **THEN** el resultado tiene `semaforo` = "LLENA"

### Requirement: Orden por nombre

La lista DEBE estar ordenada ascendentemente por `nombre`, con comparación de texto en español que ignora mayúsculas y tildes (p. ej. `localeCompare(b, "es", { sensitivity: "base" })`). (Origen: E1 R7, [US-1]; ver pregunta abierta 2)

#### Scenario: [US-1] CA8 orden por nombre

- **GIVEN** los datos semilla
- **WHEN** se consulta `GET /estaciones`
- **THEN** "Biblioteca General" aparece antes que "CPI", "CPI" antes que "ETSA", "ETSA" antes que "ETSID" y "ETSID" antes que "ETSINF"
