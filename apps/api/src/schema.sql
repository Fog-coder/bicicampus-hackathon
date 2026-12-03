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
  estado TEXT NOT NULL CHECK (estado IN ('DISPONIBLE','RESERVADO','EN_USO','AVERIADO','FUERA_DE_ESTACION')),
  bateria INTEGER CHECK (bateria IS NULL OR bateria BETWEEN 0 AND 100),
  zona_id TEXT REFERENCES zona(id)
);

CREATE TABLE IF NOT EXISTS usuario (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('USUARIO','OPERARIO','GESTOR'))
);

CREATE TABLE IF NOT EXISTS reserva (
  id TEXT PRIMARY KEY,
  vehiculo_id TEXT NOT NULL REFERENCES vehiculo(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  creada_en TEXT NOT NULL,
  expira_en TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('ACTIVA','CONSUMIDA','CADUCADA'))
);

CREATE TABLE IF NOT EXISTS prestamo (
  id TEXT PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  vehiculo_id TEXT NOT NULL REFERENCES vehiculo(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  estacion_origen_id TEXT NOT NULL REFERENCES estacion(id),
  estacion_destino_id TEXT REFERENCES estacion(id),
  zona_destino_id TEXT REFERENCES zona(id),
  inicio TEXT NOT NULL,
  fin TEXT,
  minutos INTEGER,
  estado TEXT NOT NULL CHECK (estado IN ('EN_CURSO','FINALIZADO')),
  excedido INTEGER NOT NULL DEFAULT 0 CHECK (excedido IN (0,1)),
  importe_cent INTEGER,
  recargo_cent INTEGER,
  bono_aplicado TEXT
);

CREATE TABLE IF NOT EXISTS bono (
  id TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('BASICO','PLUS')),
  desde TEXT NOT NULL,
  hasta TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS zona (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('LIBRE','PROHIBIDA'))
);

CREATE TABLE IF NOT EXISTS incidencia (
  id TEXT PRIMARY KEY,
  vehiculo_id TEXT NOT NULL REFERENCES vehiculo(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('FRENOS','PINCHAZO','BATERIA','LUCES','CADENA','OTRO')),
  gravedad TEXT NOT NULL CHECK (gravedad IN ('GRAVE','LEVE')),
  descripcion TEXT NOT NULL CHECK (length(descripcion) BETWEEN 5 AND 200),
  estado TEXT NOT NULL CHECK (estado IN ('ABIERTA','EN_REPARACION','RESUELTA')),
  creada_en TEXT NOT NULL,
  resuelta_en TEXT
);
