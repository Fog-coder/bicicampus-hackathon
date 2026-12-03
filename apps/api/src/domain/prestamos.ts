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
