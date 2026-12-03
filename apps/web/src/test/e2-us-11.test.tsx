import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../App';

const ESTACIONES = [
  { id: 'ST-08', nombre: 'Acceso Camino de Vera', capacidad: 16, bicisDisponibles: 4, patinetesDisponibles: 2, docksLibres: 9, semaforo: 'NORMAL' },
  { id: 'ST-01', nombre: 'Ágora', capacidad: 16, bicisDisponibles: 10, patinetesDisponibles: 4, docksLibres: 2, semaforo: 'NORMAL' },
  { id: 'ST-06', nombre: 'Área Deportiva', capacidad: 16, bicisDisponibles: 10, patinetesDisponibles: 3, docksLibres: 3, semaforo: 'NORMAL' },
  { id: 'ST-02', nombre: 'Biblioteca General', capacidad: 14, bicisDisponibles: 8, patinetesDisponibles: 3, docksLibres: 3, semaforo: 'NORMAL' },
  { id: 'ST-07', nombre: 'CPI', capacidad: 12, bicisDisponibles: 5, patinetesDisponibles: 1, docksLibres: 6, semaforo: 'NORMAL' },
  { id: 'ST-05', nombre: 'ETSA', capacidad: 12, bicisDisponibles: 6, patinetesDisponibles: 2, docksLibres: 4, semaforo: 'NORMAL' },
  { id: 'ST-04', nombre: 'ETSID', capacidad: 12, bicisDisponibles: 7, patinetesDisponibles: 2, docksLibres: 3, semaforo: 'NORMAL' },
  { id: 'ST-03', nombre: 'ETSINF', capacidad: 14, bicisDisponibles: 9, patinetesDisponibles: 3, docksLibres: 2, semaforo: 'NORMAL' },
];

const VEHICULOS = [
  { id: 'B-001', tipo: 'BICI', estacionId: 'ST-01', estado: 'DISPONIBLE', bateria: null, reservable: true, marca: null },
  { id: 'P-002', tipo: 'PATINETE', estacionId: 'ST-01', estado: 'DISPONIBLE', bateria: 96, reservable: true, marca: null },
  { id: 'P-004', tipo: 'PATINETE', estacionId: 'ST-01', estado: 'DISPONIBLE', bateria: 88, reservable: true, marca: null },
  { id: 'P-018', tipo: 'PATINETE', estacionId: 'ST-07', estado: 'DISPONIBLE', bateria: 19, reservable: false, marca: 'batería baja' },
];

const RESERVA = { id: 'RES-T1', vehiculoId: 'P-002', usuarioId: 'u1', creadaEn: '2026-12-01T08:10:00.000Z', expiraEn: '2026-12-01T08:20:00.000Z', estado: 'ACTIVA' };
const PRESTAMO = { id: 'PRE-T1', codigo: 'BC-7K3Q', vehiculoId: 'B-001', usuarioId: 'u1', estacionOrigenId: 'ST-01', estacionDestinoId: null, inicio: '2026-12-01T08:10:00.000Z', fin: null, minutos: null, estado: 'EN_CURSO', excedido: false };
const DEVUELTO = { ...PRESTAMO, estacionDestinoId: 'ST-05', fin: '2026-12-01T08:50:00.000Z', minutos: 40, estado: 'FINALIZADO' };

type Respuesta = { ok: boolean; status: number; json: () => Promise<unknown> };
const res = (status: number, cuerpo: unknown): Respuesta => ({ ok: status >= 200 && status < 300, status, json: async () => cuerpo });

type Handler = (headers: Record<string, string>, init?: RequestInit) => Respuesta;

function mockFetch(posts: Record<string, Handler> = {}, enCurso: Handler = () => res(200, { prestamo: null })) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = (init?.headers ?? {}) as Record<string, string>;
    if (method === 'GET') {
      if (url === '/api/estaciones') return res(200, ESTACIONES) as Response;
      if (url === '/api/vehiculos' || url.startsWith('/api/vehiculos?')) return res(200, VEHICULOS) as Response;
      if (url === '/api/prestamos/en-curso') return enCurso(headers, init) as Response;
    } else {
      const h = posts[`${method} ${url}`];
      if (h) return h(headers, init) as Response;
    }
    throw new Error(`Petición no prevista: ${method} ${url}`);
  });
}

type Spy = ReturnType<typeof mockFetch>;
const llamadas = (spy: Spy, method: string, url: string) =>
  spy.mock.calls.filter(([u, i]) => String(u) === url && (i?.method ?? 'GET') === method);
const cabecera = (c: Spy['mock']['calls'][number], nombre: string) =>
  ((c[1]?.headers ?? {}) as Record<string, string>)[nombre];

const fichaDe = async (id: string) => {
  const lista = await screen.findByRole('list', { name: 'Lista de vehículos' });
  const fila = (await within(lista).findByText(id)).closest('li') as HTMLElement;
  fireEvent.click(within(fila).getByRole('button', { name: 'Ficha' }));
  return screen.getByRole('region', { name: 'Ficha de vehículo' });
};

const desbloquearB001 = () => ({ 'POST /api/vehiculos/B-001/desbloquear': () => res(201, PRESTAMO) });

async function abrirBloque(posts: Record<string, Handler> = {}) {
  const spy = mockFetch({ ...desbloquearB001(), ...posts });
  render(<App />);
  const ficha = await fichaDe('B-001');
  fireEvent.click(within(ficha).getByRole('button', { name: 'Desbloquear' }));
  const bloque = await screen.findByRole('region', { name: 'Tu préstamo' });
  return { spy, bloque };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('[US-11] Acciones del vehículo desde la pantalla', () => {
  it('[US-11] CA1 ficha del vehículo con acciones', async () => {
    // GIVEN
    mockFetch();
    render(<App />);
    const lista = await screen.findByRole('list', { name: 'Lista de vehículos' });
    const fila = (await within(lista).findByText('P-004')).closest('li') as HTMLElement;
    expect(screen.queryByRole('region', { name: 'Ficha de vehículo' })).toBeNull();
    // WHEN
    fireEvent.click(within(fila).getByRole('button', { name: 'Ficha' }));
    // THEN
    const ficha = screen.getByRole('region', { name: 'Ficha de vehículo' });
    expect(within(ficha).getByText(/P-004/)).toBeTruthy();
    expect(within(ficha).getByText(/Patinete/)).toBeTruthy();
    expect(within(ficha).getByText(/Ágora/)).toBeTruthy();
    expect(within(ficha).getByText(/batería 88 %/)).toBeTruthy();
    expect(within(ficha).getByText('DISPONIBLE')).toBeTruthy();
    expect(within(ficha).getByRole('button', { name: 'Reservar 10 min' })).toBeTruthy();
    expect(within(ficha).getByRole('button', { name: 'Desbloquear' })).toBeTruthy();
    // WHEN (bici)
    fireEvent.click(within(within(lista).getByText('B-001').closest('li') as HTMLElement).getByRole('button', { name: 'Ficha' }));
    // THEN (bici)
    const fichaBici = screen.getByRole('region', { name: 'Ficha de vehículo' });
    expect(within(fichaBici).getByRole('heading', { name: 'B-001 · Bici · Ágora' })).toBeTruthy();
    expect(within(fichaBici).queryByText(/batería/i)).toBeNull();
  });

  it('[US-11] CA2 reservar desde la pantalla', async () => {
    // GIVEN
    const spy = mockFetch({ 'POST /api/vehiculos/P-002/reservar': () => res(201, RESERVA) });
    render(<App />);
    const ficha = await fichaDe('P-002');
    // WHEN
    fireEvent.click(within(ficha).getByRole('button', { name: 'Reservar 10 min' }));
    // THEN
    await waitFor(() => expect(llamadas(spy, 'POST', '/api/vehiculos/P-002/reservar').length).toBe(1));
    expect(cabecera(llamadas(spy, 'POST', '/api/vehiculos/P-002/reservar')[0]!, 'X-Usuario-Id')).toBe('u1');
    const f = screen.getByRole('region', { name: 'Ficha de vehículo' });
    expect(await within(f).findByText('RESERVADO')).toBeTruthy();
    expect(within(f).queryByText('DISPONIBLE')).toBeNull();
  });

  it('[US-11] CA3 desbloquear desde la pantalla y ver el préstamo', async () => {
    // GIVEN
    const spy = mockFetch(desbloquearB001());
    render(<App />);
    const ficha = await fichaDe('B-001');
    expect(screen.queryByRole('region', { name: 'Tu préstamo' })).toBeNull();
    // WHEN
    fireEvent.click(within(ficha).getByRole('button', { name: 'Desbloquear' }));
    // THEN
    const bloque = await screen.findByRole('region', { name: 'Tu préstamo' });
    const url = '/api/vehiculos/B-001/desbloquear';
    expect(llamadas(spy, 'POST', url).length).toBe(1);
    expect(cabecera(llamadas(spy, 'POST', url)[0]!, 'X-Usuario-Id')).toBe('u1');
    expect(within(bloque).getByRole('heading', { name: 'Tu préstamo BC-7K3Q' })).toBeTruthy();
    expect(within(bloque).getByText('B-001 · desde Ágora')).toBeTruthy();
  });

  it('[US-11] CA4 error de batería insuficiente', async () => {
    // GIVEN
    mockFetch({ 'POST /api/vehiculos/P-018/desbloquear': () => res(409, { code: 'BATERIA_INSUFICIENTE' }) });
    render(<App />);
    const ficha = await fichaDe('P-018');
    expect(within(ficha).queryByRole('alert')).toBeNull();
    // WHEN
    fireEvent.click(within(ficha).getByRole('button', { name: 'Desbloquear' }));
    // THEN
    const alerta = await within(ficha).findByRole('alert');
    expect(alerta.textContent).toBe('Este patinete no tiene batería suficiente (BATERIA_INSUFICIENTE)');
    expect(screen.queryByRole('region', { name: 'Tu préstamo' })).toBeNull();
  });

  it('[US-11] CA5 préstamo en curso al abrir la pantalla', async () => {
    // GIVEN
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T08:33:41.000Z'));
    const spy = mockFetch({}, (headers) =>
      headers['X-Usuario-Id'] === 'u1' ? res(200, { prestamo: PRESTAMO }) : res(200, { prestamo: null }),
    );
    // WHEN
    render(<App />);
    // THEN
    const bloque = await screen.findByRole('region', { name: 'Tu préstamo' });
    expect(within(bloque).getByRole('heading', { name: 'Tu préstamo BC-7K3Q' })).toBeTruthy();
    expect(within(bloque).getByText('B-001 · desde Ágora')).toBeTruthy();
    expect(within(bloque).getByTestId('cronometro').textContent).toBe('00:23:41');
    expect(within(bloque).getByLabelText('Devolver en')).toBeTruthy();
    expect(within(bloque).getByRole('button', { name: 'Devolver' })).toBeTruthy();
    const u1 = llamadas(spy, 'GET', '/api/prestamos/en-curso');
    expect(u1.some((c) => cabecera(c, 'X-Usuario-Id') === 'u1')).toBe(true);
    fireEvent.change(screen.getByLabelText('Usuario de demo'), { target: { value: 'u2' } });
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Tu préstamo' })).toBeNull());
    const todas = llamadas(spy, 'GET', '/api/prestamos/en-curso');
    expect(todas.some((c) => cabecera(c, 'X-Usuario-Id') === 'u2')).toBe(true);
  });

  it('[US-11] CA6 selector de estación de devolución', async () => {
    // GIVEN
    const { bloque } = await abrirBloque();
    // WHEN
    const select = within(bloque).getByLabelText('Devolver en');
    const opciones = within(select).getAllByRole('option');
    // THEN
    expect(opciones.length).toBe(8);
    expect(opciones.map((o) => o.textContent)).toEqual([
      'Acceso Camino de Vera', 'Ágora', 'Área Deportiva', 'Biblioteca General', 'CPI', 'ETSA', 'ETSID', 'ETSINF',
    ]);
    expect(opciones.some((o) => (o.textContent ?? '').includes('Cubos (en obras)'))).toBe(false);
    expect(within(bloque).getByRole('button', { name: 'Devolver' })).toBeTruthy();
  });

  it('[US-11] CA7 devolver desde la pantalla', async () => {
    // GIVEN
    const url = '/api/prestamos/PRE-T1/devolver';
    const { spy, bloque } = await abrirBloque({ [`POST ${url}`]: () => res(200, DEVUELTO) });
    // WHEN
    fireEvent.change(within(bloque).getByLabelText('Devolver en'), { target: { value: 'ST-05' } });
    fireEvent.click(within(bloque).getByRole('button', { name: 'Devolver' }));
    // THEN
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Tu préstamo' })).toBeNull());
    const llamada = llamadas(spy, 'POST', url)[0]!;
    expect(cabecera(llamada, 'X-Usuario-Id')).toBe('u1');
    expect(cabecera(llamada, 'Content-Type')).toBe('application/json');
    expect(llamada[1]?.body).toBe('{"estacionId":"ST-05"}');
  });

  it('[US-11] CA8 error al devolver en una estación llena', async () => {
    // GIVEN
    const { bloque } = await abrirBloque({
      'POST /api/prestamos/PRE-T1/devolver': () => res(409, { code: 'ESTACION_LLENA' }),
    });
    expect(within(bloque).queryByRole('alert')).toBeNull();
    // WHEN
    fireEvent.click(within(bloque).getByRole('button', { name: 'Devolver' }));
    // THEN
    const alerta = await within(bloque).findByRole('alert');
    expect(alerta.textContent).toBe('ESTACION_LLENA');
    const sigue = screen.getByRole('region', { name: 'Tu préstamo' });
    expect(within(sigue).getByRole('heading', { name: 'Tu préstamo BC-7K3Q' })).toBeTruthy();
  });
});
