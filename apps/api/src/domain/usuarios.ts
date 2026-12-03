const MS_DIA = 24 * 60 * 60 * 1000;
const VENTANA_EXCESOS_MS = 30 * MS_DIA;
const DURACION_BLOQUEO_MS = 7 * MS_DIA;

export type Bloqueo = { bloqueado: boolean; hasta: Date | null };

// excesos = `fin` de los préstamos FINALIZADO con excedido = 1 del usuario (cualquier orden).
// Pares consecutivos (por fecha) separados <= 30 días; el par está activo si
// 0 <= now - segundo < 7 días; hasta = segundo + 7 días del par activo con segundo más reciente.
export function calcularBloqueo(excesos: Date[], now: Date): Bloqueo {
  const ordenados = [...excesos].sort((a, b) => a.getTime() - b.getTime());
  const ahora = now.getTime();
  let hasta: Date | null = null;
  for (let i = 1; i < ordenados.length; i++) {
    const anterior = ordenados[i - 1]!.getTime();
    const reciente = ordenados[i]!.getTime();
    const separados = reciente - anterior <= VENTANA_EXCESOS_MS;
    const transcurrido = ahora - reciente;
    if (separados && transcurrido >= 0 && transcurrido < DURACION_BLOQUEO_MS) {
      hasta = new Date(reciente + DURACION_BLOQUEO_MS);
    }
  }
  return hasta ? { bloqueado: true, hasta } : { bloqueado: false, hasta: null };
}

// Misma firma que hoy: calcularBloqueo(excesos, now).bloqueado
export function estaBloqueado(excesos: Date[], now: Date): boolean {
  return calcularBloqueo(excesos, now).bloqueado;
}
