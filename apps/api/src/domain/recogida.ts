import type { EstadoVehiculo } from './estaciones.js';

export type CodigoErrorRecogida = 'ROL_NO_AUTORIZADO' | 'VEHICULO_NO_DISPONIBLE' | 'ESTACION_NO_OPERATIVA' | 'ESTACION_LLENA';

// Devuelve el primer fallo en orden rol, estado del vehículo, estación, dock libre, o null si la recogida es válida.
export function validarRecogida(i: {
  rol: 'USUARIO' | 'OPERARIO' | 'GESTOR';
  estadoVehiculo: EstadoVehiculo;
  estacion: { activa: boolean } | null; // null si no existe
  docksLibres: number; // ignorado si estacion es null
}): CodigoErrorRecogida | null {
  if (i.rol !== 'OPERARIO') return 'ROL_NO_AUTORIZADO';
  if (i.estadoVehiculo !== 'FUERA_DE_ESTACION') return 'VEHICULO_NO_DISPONIBLE';
  if (i.estacion === null || !i.estacion.activa) return 'ESTACION_NO_OPERATIVA';
  if (i.docksLibres < 1) return 'ESTACION_LLENA';
  return null;
}
