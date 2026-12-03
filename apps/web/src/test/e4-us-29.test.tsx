import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '../App';

const ESTACIONES = [
  { id: 'ST-01', nombre: 'Ágora', capacidad: 16, bicisDisponibles: 10, patinetesDisponibles: 4, docksLibres: 2, semaforo: 'NORMAL' },
];

const VEHICULOS = [
  { id: 'B-060', tipo: 'BICI', estacionId: 'ST-01', estado: 'AVERIADO', bateria: null, reservable: false, marca: null },
  { id: 'B-004', tipo: 'BICI', estacionId: 'ST-01', estado: 'DISPONIBLE', bateria: null, reservable: true, marca: null },
];

const INCIDENCIAS = [
  { id: 'INC-01', vehiculoId: 'B-060', usuarioId: 'u2', tipo: 'FRENOS', gravedad: 'GRAVE', descripcion: 'Freno trasero sin respuesta', estado: 'ABIERTA', creadaEn: '2026-11-29T09:00:00.000Z', resueltaEn: null },
  { id: 'INC-T1', vehiculoId: 'B-004', usuarioId: 'u1', tipo: 'LUCES', gravedad: 'LEVE', descripcion: 'Luz trasera no enciende', estado: 'ABIERTA', creadaEn: '2026-11-30T10:00:00.000Z', resueltaEn: null },
];

const res = (status: number, cuerpo: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => cuerpo }) as Response;

function mockFetch() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    if (method === 'GET') {
      if (url === '/api/estaciones') return res(200, ESTACIONES);
      if (url === '/api/vehiculos' || url.startsWith('/api/vehiculos?')) return res(200, VEHICULOS);
      if (url === '/api/prestamos/en-curso') return res(200, { prestamo: null });
      if (url === '/api/incidencias?estado=ABIERTA') return res(200, INCIDENCIAS);
    }
    throw new Error(`Petición no prevista: ${method} ${url}`);
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('[US-29] Cola de incidencias del operario', () => {
  it('[US-29] CA8 la pantalla muestra la cola del operario', async () => {
    // GIVEN
    const spy = mockFetch();
    render(<App />);
    await screen.findByRole('list', { name: 'Lista de vehículos' });
    expect(screen.queryByRole('region', { name: 'Cola del operario' })).toBeNull();
    expect(spy.mock.calls.some(([u]) => String(u).startsWith('/api/incidencias'))).toBe(false);
    // WHEN
    fireEvent.change(screen.getByLabelText('Usuario de demo'), { target: { value: 'u4' } });
    // THEN
    const seccion = await screen.findByRole('region', { name: 'Cola del operario' });
    const lista = await within(seccion).findByRole('list', { name: 'Cola de incidencias' });
    const filas = within(lista).getAllByRole('listitem');
    expect(filas).toHaveLength(2);
    expect(within(filas[0]!).getByText('GRAVE')).toBeTruthy();
    expect(within(filas[0]!).getByText('B-060')).toBeTruthy();
    expect(within(filas[0]!).getByText('Frenos')).toBeTruthy();
    expect(within(filas[0]!).getByText('"Freno trasero sin respuesta"')).toBeTruthy();
    expect(within(filas[0]!).getByText('ABIERTA')).toBeTruthy();
    expect(within(filas[0]!).getByRole('button', { name: 'Tomar' })).toBeTruthy();
    expect(within(filas[1]!).getByText('LEVE')).toBeTruthy();
    expect(within(filas[1]!).getByText('B-004')).toBeTruthy();
    expect(within(filas[1]!).getByText('Luces')).toBeTruthy();
    expect(within(filas[1]!).getByText('"Luz trasera no enciende"')).toBeTruthy();
    expect(within(filas[1]!).getByText('ABIERTA')).toBeTruthy();
    expect(within(filas[1]!).getByRole('button', { name: 'Tomar' })).toBeTruthy();
    const llamada = spy.mock.calls.find(([u]) => String(u) === '/api/incidencias?estado=ABIERTA');
    expect(llamada).toBeTruthy();
    expect((llamada![1]?.method ?? 'GET')).toBe('GET');
    expect(((llamada![1]?.headers ?? {}) as Record<string, string>)['X-Usuario-Id']).toBe('u4');
  });
});
