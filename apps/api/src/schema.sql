CREATE TABLE IF NOT EXISTS estacion (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  capacidad INTEGER NOT NULL CHECK (capacidad > 0),
  activa INTEGER NOT NULL CHECK (activa IN (0,1))
);

CREATE TABLE IF NOT EXISTS vehiculo (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('BICI','PATINETE')),
  estacion_id TEXT REFERENCES estacion(id),
  estado TEXT NOT NULL CHECK (estado IN ('DISPONIBLE','RESERVADO','EN_USO','AVERIADO')),
  bateria INTEGER CHECK (bateria IS NULL OR bateria BETWEEN 0 AND 100)
);
