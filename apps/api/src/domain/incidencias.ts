import type { EstadoVehiculo, TipoVehiculo } from './estaciones.js';
import type { RolUsuario } from './zonas.js';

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

// shortcut: FUERA_DE_ESTACION no tiene CA en US-27 (sin cambio), revisar en US-31.
export function efectoIncidencia(
  gravedad: GravedadIncidencia,
  estadoVehiculo: EstadoVehiculo,
): { estado: EstadoVehiculo; anulaReserva: boolean } {
  if (gravedad === 'LEVE' || estadoVehiculo === 'EN_USO' || estadoVehiculo === 'FUERA_DE_ESTACION') {
    return { estado: estadoVehiculo, anulaReserva: false };
  }
  return { estado: 'AVERIADO', anulaReserva: estadoVehiculo === 'RESERVADO' };
}

// R7 (US-28): GRAVE del titular, sobre el vehículo del préstamo, creada desde el inicio (sin `estado`).
export function titularReportoGrave(
  incidencias: { vehiculoId: string; usuarioId: string; gravedad: GravedadIncidencia; creadaEn: Date }[],
  prestamo: { usuarioId: string; vehiculoId: string; inicio: Date },
): boolean {
  return incidencias.some(
    (i) =>
      i.usuarioId === prestamo.usuarioId &&
      i.vehiculoId === prestamo.vehiculoId &&
      i.gravedad === 'GRAVE' &&
      i.creadaEn.getTime() >= prestamo.inicio.getTime(),
  );
}

// US-29: solo el operario ve la cola de incidencias.
export function puedeVerCola(rol: 'USUARIO' | 'OPERARIO' | 'GESTOR'): boolean {
  return rol === 'OPERARIO';
}

// US-29 (R10): GRAVE antes que LEVE; a igual gravedad, la más antigua primero. No muta la entrada.
export function ordenarCola<T extends { gravedad: GravedadIncidencia; creadaEn: Date }>(incidencias: T[]): T[] {
  const peso = (g: GravedadIncidencia) => (g === 'GRAVE' ? 0 : 1);
  return [...incidencias].sort(
    (a, b) => peso(a.gravedad) - peso(b.gravedad) || a.creadaEn.getTime() - b.creadaEn.getTime(),
  );
}

// Una GRAVE sin resolver (de cualquier usuario) deja el vehículo averiado al devolverlo.
export function estadoAlDevolver(
  incidencias: { gravedad: GravedadIncidencia; estado: EstadoIncidencia }[],
): 'DISPONIBLE' | 'AVERIADO' {
  return incidencias.some((i) => i.gravedad === 'GRAVE' && i.estado !== 'RESUELTA') ? 'AVERIADO' : 'DISPONIBLE';
}

export type CodigoErrorCambioEstado = 'ROL_NO_AUTORIZADO' | 'TRANSICION_INVALIDA';

// R8: solo OPERARIO cambia el estado (se evalúa antes). R9: solo ABIERTA->EN_REPARACION y EN_REPARACION->RESUELTA.
export function validarCambioEstado(i: {
  rol: RolUsuario;
  actual: EstadoIncidencia;
  destino: EstadoIncidencia;
}): CodigoErrorCambioEstado | null {
  if (i.rol !== 'OPERARIO') return 'ROL_NO_AUTORIZADO';
  const permitida =
    (i.actual === 'ABIERTA' && i.destino === 'EN_REPARACION') ||
    (i.actual === 'EN_REPARACION' && i.destino === 'RESUELTA');
  return permitida ? null : 'TRANSICION_INVALIDA';
}
