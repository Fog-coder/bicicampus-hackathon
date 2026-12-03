export type RolUsuario = 'USUARIO' | 'OPERARIO' | 'GESTOR';

export function puedeCrearZona(rol: RolUsuario): boolean {
  return rol === 'GESTOR';
}
