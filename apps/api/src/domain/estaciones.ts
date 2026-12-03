export type TipoVehiculo = 'BICI' | 'PATINETE';
export type EstadoVehiculo = 'DISPONIBLE' | 'RESERVADO' | 'EN_USO' | 'AVERIADO' | 'FUERA_DE_ESTACION';
export type Semaforo = 'VACIA' | 'LLENA' | 'NORMAL';

// Un EN_USO ya salió de la estación: no ocupa dock.
export function calcularDisponibilidad(
  capacidad: number,
  vehiculos: ReadonlyArray<{ tipo: TipoVehiculo; estado: EstadoVehiculo }>,
): { bicisDisponibles: number; patinetesDisponibles: number; docksLibres: number; semaforo: Semaforo } {
  const presentes = vehiculos.filter((v) => v.estado !== 'EN_USO').length;
  const bicisDisponibles = vehiculos.filter((v) => v.tipo === 'BICI' && v.estado === 'DISPONIBLE').length;
  const patinetesDisponibles = vehiculos.filter((v) => v.tipo === 'PATINETE' && v.estado === 'DISPONIBLE').length;
  const docksLibres = capacidad - presentes;
  const semaforo: Semaforo =
    docksLibres === 0 ? 'LLENA' : bicisDisponibles + patinetesDisponibles === 0 ? 'VACIA' : 'NORMAL';
  return { bicisDisponibles, patinetesDisponibles, docksLibres, semaforo };
}
