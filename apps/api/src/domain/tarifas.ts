import type { TipoVehiculo } from './estaciones.js';

const MINUTOS_GRATIS_BICI = 30;
const CENT_POR_BLOQUE_BICI = 50;
const MINUTOS_POR_BLOQUE_BICI = 15;
const CENT_DESBLOQUEO_PATINETE = 50;
const CENT_POR_MINUTO_PATINETE = 15;
const MINUTOS_GRATIS_BICI_CON_BONO = 60;

export type TipoBono = 'BASICO' | 'PLUS';

// Tarifa estándar (R1) en céntimos, sin bono ni recargo. `minutos` ya viene redondeado hacia arriba.
export function calcularImporteBase(tipo: TipoVehiculo, minutos: number): number {
  if (tipo === 'PATINETE') return CENT_DESBLOQUEO_PATINETE + CENT_POR_MINUTO_PATINETE * minutos;
  if (minutos <= MINUTOS_GRATIS_BICI) return 0;
  return CENT_POR_BLOQUE_BICI * Math.ceil((minutos - MINUTOS_GRATIS_BICI) / MINUTOS_POR_BLOQUE_BICI);
}

// Día natural (YYYY-MM-DD) de un instante en Europe/Madrid.
function diaMadrid(instante: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante);
}

// Bono vigente el día de `inicio` (Europe/Madrid), con `desde` y `hasta` incluidos (R2).
export function bonoVigente(
  bonos: { tipo: TipoBono; desde: string; hasta: string }[],
  inicio: Date,
): TipoBono | null {
  const dia = diaMadrid(inicio);
  const vigente = bonos.find((b) => b.desde <= dia && dia <= b.hasta);
  return vigente ? vigente.tipo : null;
}

// Importe en céntimos con bono (R2). Sin bono, o patinete con BASICO, es la tarifa estándar.
export function calcularImporte(tipo: TipoVehiculo, minutos: number, bono: TipoBono | null): number {
  if (tipo === 'BICI' && bono !== null) {
    return CENT_POR_BLOQUE_BICI * Math.ceil(Math.max(0, minutos - MINUTOS_GRATIS_BICI_CON_BONO) / MINUTOS_POR_BLOQUE_BICI);
  }
  if (tipo === 'PATINETE' && bono === 'PLUS') {
    return Math.floor((calcularImporteBase(tipo, minutos) + 1) / 2);
  }
  return calcularImporteBase(tipo, minutos);
}

// Tope diario de tarifas (R3): máximo que un titular paga por día natural, en céntimos.
export const TOPE_DIARIO_CENT = 600;

// Importe limitado a lo que falta hasta el tope diario (R3). Nunca negativo.
export function aplicarTope(importeCent: number, pagadoHoyCent: number): number {
  return Math.min(importeCent, Math.max(0, TOPE_DIARIO_CENT - pagadoHoyCent));
}

// Recargo de devolución libre (C5), en céntimos. Va fuera de bono y de tope.
export const RECARGO_LIBRE_CENT = 100;
export function recargoDevolucionLibre(esLibre: boolean): number {
  return esLibre ? RECARGO_LIBRE_CENT : 0;
}

// Recargo por exceso de uso (R4) en céntimos: 5,00 € si el préstamo queda excedido, 0 si no.
export const RECARGO_EXCESO_CENT = 500;

export function calcularRecargo(excedido: boolean): number {
  return excedido ? RECARGO_EXCESO_CENT : 0;
}

// Suma de importes (null = 0) de los préstamos cuyo `fin` cae el mismo día natural (Madrid) que `instante`.
export function totalPagadoDia(
  prestamos: { fin: Date; importeCent: number | null }[],
  instante: Date,
): number {
  const dia = diaMadrid(instante);
  return prestamos
    .filter((p) => diaMadrid(p.fin) === dia)
    .reduce((suma, p) => suma + (p.importeCent ?? 0), 0);
}
