import type { EstadoVehiculo, TipoVehiculo } from './estaciones.js';

export type Vehiculo = { id: string; tipo: TipoVehiculo; estacionId: string | null; estado: EstadoVehiculo; bateria: number | null };
export type FiltrosVehiculos = { tipo?: TipoVehiculo; estacionId?: string; soloDisponibles?: boolean; bateriaMin?: number };

export const UMBRAL_BATERIA_BAJA = 20;
export type ReservaBateria = { reservable: boolean; marca: 'batería baja' | null };

// Derivado al responder: no se guarda en BD.
export function evaluarBateria(bateria: number): ReservaBateria {
  return bateria < UMBRAL_BATERIA_BAJA ? { reservable: false, marca: 'batería baja' } : { reservable: true, marca: null };
}

// Las bicis tienen bateria null: bateriaMin las excluye siempre, incluso con 0.
export function filtrarVehiculos(vehiculos: ReadonlyArray<Vehiculo>, filtros: FiltrosVehiculos): Vehiculo[] {
  return vehiculos
    .filter((v) => filtros.tipo === undefined || v.tipo === filtros.tipo)
    .filter((v) => filtros.estacionId === undefined || v.estacionId === filtros.estacionId)
    .filter((v) => !filtros.soloDisponibles || v.estado === 'DISPONIBLE')
    .filter((v) => filtros.bateriaMin === undefined || (v.bateria !== null && v.bateria >= filtros.bateriaMin))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
