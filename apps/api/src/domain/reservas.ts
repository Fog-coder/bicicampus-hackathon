import type { EstadoVehiculo, TipoVehiculo } from './estaciones.js';

export const DURACION_RESERVA_MIN = 10;
export const UMBRAL_BATERIA_RESERVA = 20;

export type CodigoErrorReserva =
  | 'FUERA_DE_SERVICIO'
  | 'VEHICULO_NO_DISPONIBLE'
  | 'USUARIO_BLOQUEADO'
  | 'PRESTAMO_ACTIVO'
  | 'BATERIA_INSUFICIENTE';

const APERTURA_MIN = 7 * 60;
const CIERRE_MIN = 22 * 60;

const formatoMadrid = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// Horario de servicio [07:00, 22:00) en hora de Madrid.
export function dentroDeHorario(now: Date): boolean {
  const partes = formatoMadrid.formatToParts(now);
  const horas = Number(partes.find((p) => p.type === 'hour')?.value ?? 0);
  const minutos = Number(partes.find((p) => p.type === 'minute')?.value ?? 0);
  const minutosDelDia = horas * 60 + minutos;
  return minutosDelDia >= APERTURA_MIN && minutosDelDia < CIERRE_MIN;
}

export function calcularExpiracion(creadaEn: Date): Date {
  return new Date(creadaEn.getTime() + DURACION_RESERVA_MIN * 60_000);
}

// Ids de las reservas ACTIVA con now >= expiraEn, en el orden recibido.
export function reservasACaducar(
  reservas: { id: string; estado: 'ACTIVA' | 'CONSUMIDA' | 'CADUCADA'; expiraEn: Date }[],
  now: Date,
): string[] {
  return reservas
    .filter((r) => r.estado === 'ACTIVA' && now.getTime() >= r.expiraEn.getTime())
    .map((r) => r.id);
}

// Devuelve el primer fallo en orden R1..R5, o null si la reserva cumple todas las reglas.
export function validarReserva(i: {
  now: Date;
  vehiculo: { estado: EstadoVehiculo; tipo: TipoVehiculo; bateria: number | null };
  usuarioBloqueado: boolean;
  tieneReservaOPrestamoActivo: boolean;
}): CodigoErrorReserva | null {
  if (!dentroDeHorario(i.now)) return 'FUERA_DE_SERVICIO';
  if (i.vehiculo.estado !== 'DISPONIBLE') return 'VEHICULO_NO_DISPONIBLE';
  if (i.usuarioBloqueado) return 'USUARIO_BLOQUEADO';
  if (i.tieneReservaOPrestamoActivo) return 'PRESTAMO_ACTIVO';
  if (i.vehiculo.bateria !== null && i.vehiculo.bateria < UMBRAL_BATERIA_RESERVA) return 'BATERIA_INSUFICIENTE';
  return null;
}
