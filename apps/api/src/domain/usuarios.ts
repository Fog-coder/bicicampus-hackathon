const MS_DIA = 24 * 60 * 60 * 1000;
const VENTANA_EXCESOS_MS = 30 * MS_DIA;
const DURACION_BLOQUEO_MS = 7 * MS_DIA;

// excesos = `fin` de los préstamos FINALIZADO con excedido = 1 del usuario.
// Bloqueado si hay dos excesos separados como máximo 30 días cuyo segundo (el más reciente)
// es anterior a now y lleva menos de 7 días.
export function estaBloqueado(excesos: Date[], now: Date): boolean {
  const ordenados = [...excesos].sort((a, b) => a.getTime() - b.getTime());
  const ahora = now.getTime();
  for (let i = 1; i < ordenados.length; i++) {
    const anterior = ordenados[i - 1]!.getTime();
    const reciente = ordenados[i]!.getTime();
    const separados = reciente - anterior <= VENTANA_EXCESOS_MS;
    const transcurrido = ahora - reciente;
    if (separados && transcurrido > 0 && transcurrido < DURACION_BLOQUEO_MS) return true;
  }
  return false;
}
