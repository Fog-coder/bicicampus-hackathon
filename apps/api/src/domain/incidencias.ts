import type { TipoVehiculo } from './estaciones.js';

export type TipoIncidencia = 'FRENOS' | 'PINCHAZO' | 'BATERIA' | 'LUCES' | 'CADENA' | 'OTRO';
export type GravedadIncidencia = 'GRAVE' | 'LEVE';
export type EstadoIncidencia = 'ABIERTA' | 'EN_REPARACION' | 'RESUELTA';
export type CodigoErrorReporte =
  | 'DESCRIPCION_INVALIDA'
  | 'TIPO_NO_APLICABLE'
  | 'INCIDENCIA_DUPLICADA'
  | 'LIMITE_INCIDENCIAS';

export const LIMITE_INCIDENCIAS_DIA = 5;

const DIA_MADRID = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function gravedadDeTipo(tipo: TipoIncidencia): GravedadIncidencia {
  return tipo === 'FRENOS' || tipo === 'PINCHAZO' ? 'GRAVE' : 'LEVE';
}

// "Sin resolver" incluye EN_REPARACION (la épica dice "sin resolver").
export function esDuplicada(
  propias: { vehiculoId: string; tipo: TipoIncidencia; estado: EstadoIncidencia }[],
  vehiculoId: string,
  tipo: TipoIncidencia,
): boolean {
  return propias.some((p) => p.vehiculoId === vehiculoId && p.tipo === tipo && p.estado !== 'RESUELTA');
}

// en-CA devuelve AAAA-MM-DD, así que basta comparar cadenas.
export function superaLimiteDiario(creadasPrevias: Date[], now: Date): boolean {
  const hoy = DIA_MADRID.format(now);
  return creadasPrevias.filter((f) => DIA_MADRID.format(f) === hoy).length >= LIMITE_INCIDENCIAS_DIA;
}

export function validarReporte(i: {
  now: Date;
  tipo: TipoIncidencia;
  descripcion: string;
  vehiculo: { id: string; tipo: TipoVehiculo };
  propias: { vehiculoId: string; tipo: TipoIncidencia; estado: EstadoIncidencia; creadaEn: Date }[];
}): Exclude<CodigoErrorReporte, 'DESCRIPCION_INVALIDA'> | null {
  if (i.tipo === 'BATERIA' && i.vehiculo.tipo === 'BICI') return 'TIPO_NO_APLICABLE';
  if (esDuplicada(i.propias, i.vehiculo.id, i.tipo)) return 'INCIDENCIA_DUPLICADA';
  if (superaLimiteDiario(i.propias.map((p) => p.creadaEn), i.now)) return 'LIMITE_INCIDENCIAS';
  return null;
}
