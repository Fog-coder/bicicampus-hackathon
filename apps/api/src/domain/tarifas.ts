import type { TipoVehiculo } from './estaciones.js';

const MINUTOS_GRATIS_BICI = 30;
const CENT_POR_BLOQUE_BICI = 50;
const MINUTOS_POR_BLOQUE_BICI = 15;
const CENT_DESBLOQUEO_PATINETE = 50;
const CENT_POR_MINUTO_PATINETE = 15;

// Tarifa estándar (R1) en céntimos, sin bono ni recargo. `minutos` ya viene redondeado hacia arriba.
export function calcularImporteBase(tipo: TipoVehiculo, minutos: number): number {
  if (tipo === 'PATINETE') return CENT_DESBLOQUEO_PATINETE + CENT_POR_MINUTO_PATINETE * minutos;
  if (minutos <= MINUTOS_GRATIS_BICI) return 0;
  return CENT_POR_BLOQUE_BICI * Math.ceil((minutos - MINUTOS_GRATIS_BICI) / MINUTOS_POR_BLOQUE_BICI);
}
