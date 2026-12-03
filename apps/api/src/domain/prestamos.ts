import { randomInt } from 'node:crypto';
import type { EstadoVehiculo, TipoVehiculo } from './estaciones.js';
import { dentroDeHorario, UMBRAL_BATERIA_RESERVA } from './reservas.js';

export type CodigoErrorDesbloqueo =
  | 'FUERA_DE_SERVICIO'
  | 'VEHICULO_NO_DISPONIBLE'
  | 'USUARIO_BLOQUEADO'
  | 'PRESTAMO_ACTIVO'
  | 'BATERIA_INSUFICIENTE'
  | 'RESERVA_CADUCADA';

const ALFABETO_CODIGO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const LONGITUD_SUFIJO_CODIGO = 4;
const MAX_INTENTOS_CODIGO = 10;

// Devuelve el primer fallo en orden R1..R6, o null si el desbloqueo cumple todas las reglas.
export function validarDesbloqueo(i: {
  now: Date;
  vehiculo: { estado: EstadoVehiculo; tipo: TipoVehiculo; bateria: number | null };
  reservaPropia: { expiraEn: Date } | null; // Reserva ACTIVA del usuario sobre ESTE vehículo
  reservaCaducadaPropia: boolean; // última Reserva del vehículo CADUCADA del usuario
  usuarioBloqueado: boolean;
  tieneOtraReservaOPrestamoActivo: boolean; // Préstamo EN_CURSO o Reserva ACTIVA sobre otro vehículo
}): CodigoErrorDesbloqueo | null {
  // R1
  if (!dentroDeHorario(i.now)) return 'FUERA_DE_SERVICIO';
  // R2
  const disponible =
    i.vehiculo.estado === 'DISPONIBLE' || (i.vehiculo.estado === 'RESERVADO' && i.reservaPropia !== null);
  if (!disponible) return 'VEHICULO_NO_DISPONIBLE';
  // R3
  if (i.usuarioBloqueado) return 'USUARIO_BLOQUEADO';
  // R4
  if (i.tieneOtraReservaOPrestamoActivo) return 'PRESTAMO_ACTIVO';
  // R5
  if (i.vehiculo.bateria !== null && i.vehiculo.bateria < UMBRAL_BATERIA_RESERVA) return 'BATERIA_INSUFICIENTE';
  // R6
  const caducadaPorReloj = i.reservaPropia !== null && i.now.getTime() >= i.reservaPropia.expiraEn.getTime();
  if (caducadaPorReloj || i.reservaCaducadaPropia) return 'RESERVA_CADUCADA';
  return null;
}

// Genera 'BC-' + 4 caracteres de A-Z0-9 que no existan ya (hasta maxIntentos).
export function generarCodigoPrestamo(
  existe: (codigo: string) => boolean,
  aleatorio: (max: number) => number = (max) => randomInt(max),
  maxIntentos: number = MAX_INTENTOS_CODIGO,
): string {
  for (let intento = 0; intento < maxIntentos; intento++) {
    let sufijo = '';
    for (let k = 0; k < LONGITUD_SUFIJO_CODIGO; k++) {
      sufijo += ALFABETO_CODIGO.charAt(aleatorio(ALFABETO_CODIGO.length));
    }
    const codigo = `BC-${sufijo}`;
    if (!existe(codigo)) return codigo;
  }
  throw new Error('No se pudo generar un código de préstamo único');
}

export type CodigoErrorDevolucion = 'NO_ES_TITULAR' | 'ESTACION_NO_OPERATIVA' | 'ESTACION_LLENA';

// Devuelve el primer fallo en orden R7, R8, R9, o null si la devolución cumple todas las reglas.
export function validarDevolucion(i: {
  usuarioId: string; // quien devuelve
  titularId: string; // prestamo.usuarioId
  estacion: { activa: boolean } | null; // null si no existe
  docksLibres: number; // capacidad - presentes (E1 R2); ignorado si estacion es null
}): CodigoErrorDevolucion | null {
  // R7
  if (i.usuarioId !== i.titularId) return 'NO_ES_TITULAR';
  // R8
  if (i.estacion === null || !i.estacion.activa) return 'ESTACION_NO_OPERATIVA';
  // R9
  if (i.docksLibres < 1) return 'ESTACION_LLENA';
  return null;
}

export type CodigoErrorDevolucionLibre =
  | 'NO_ES_TITULAR'
  | 'DEVOLUCION_LIBRE_NO_PERMITIDA'
  | 'ZONA_PROHIBIDA'
  | 'DEVOLUCION_LIBRE_BLOQUEADA';

const MAX_DEVOLUCIONES_LIBRES = 3;

// Devuelve el primer fallo en orden R7, solo patinetes, zona no PROHIBIDA, límite 3 en 7×24 h, o null.
export function validarDevolucionLibre(i: {
  usuarioId: string; // quien devuelve
  titularId: string; // prestamo.usuarioId
  tipo: TipoVehiculo; // tipo del vehículo
  zona: { tipo: 'LIBRE' | 'PROHIBIDA' };
  devolucionesLibresEnVentana: number; // resultado de contarDevolucionesLibres
}): CodigoErrorDevolucionLibre | null {
  if (i.usuarioId !== i.titularId) return 'NO_ES_TITULAR';
  if (i.tipo === 'BICI') return 'DEVOLUCION_LIBRE_NO_PERMITIDA';
  if (i.zona.tipo === 'PROHIBIDA') return 'ZONA_PROHIBIDA';
  if (i.devolucionesLibresEnVentana >= MAX_DEVOLUCIONES_LIBRES) return 'DEVOLUCION_LIBRE_BLOQUEADA';
  return null;
}

const MS_POR_MINUTO = 60_000;
const VENTANA_LIBRES_MS = 7 * 24 * 60 * MS_POR_MINUTO;

// Cuenta los fines en la ventana móvil de 7×24 h que termina en now (fin <= now).
export function contarDevolucionesLibres(fines: Date[], now: Date): number {
  return fines.filter((f) => f.getTime() <= now.getTime() && now.getTime() - f.getTime() < VENTANA_LIBRES_MS).length;
}

// Minutos entre inicio y fin, redondeados hacia arriba.
export function calcularMinutos(inicio: Date, fin: Date): number {
  return Math.ceil((fin.getTime() - inicio.getTime()) / MS_POR_MINUTO);
}

// R11: el patinete pierde 1 % de batería cada 3 minutos (parte entera); la bici no tiene batería.
export function bateriaTrasDevolucion(
  tipo: TipoVehiculo,
  bateria: number | null,
  minutos: number,
): number | null {
  if (tipo !== 'PATINETE' || bateria === null) return bateria;
  return Math.max(0, bateria - Math.floor(minutos / 3));
}

const LIMITE_USO_MS = 240 * MS_POR_MINUTO;

// R12: un préstamo supera 4 h si la duración real es estrictamente mayor que 4 h exactas.
export function superaLimite(inicio: Date, fin: Date): boolean {
  return fin.getTime() - inicio.getTime() > LIMITE_USO_MS;
}

// R12 (mantenimiento): ids de los préstamos EN_CURSO que superan 4 h a `now`, en el orden recibido.
export function prestamosAExceder(
  prestamos: { id: string; estado: 'EN_CURSO' | 'FINALIZADO'; inicio: Date }[],
  now: Date,
): string[] {
  return prestamos
    .filter((p) => p.estado === 'EN_CURSO' && superaLimite(p.inicio, now))
    .map((p) => p.id);
}
