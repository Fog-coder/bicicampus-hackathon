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

const ESTACIONES_CA3 = [
  { id: 'ST-T1', nombre: 'Estación Llena', capacidad: 4, bicisDisponibles: 2, patinetesDisponibles: 0, docksLibres: 0, semaforo: 'LLENA' },
  { id: 'ST-T2', nombre: 'Estación Vacía', capacidad: 10, bicisDisponibles: 0, patinetesDisponibles: 0, docksLibres: 7, semaforo: 'VACIA' },
];

const pad = (n: number) => String(n).padStart(3, '0');
function estacionDe(id: string): string {
  if (['B-056', 'B-057', 'B-058', 'B-059', 'B-060', 'P-019', 'P-020'].includes(id)) return 'ST-08';
  if (id === 'P-018') return 'ST-07';
  if (['P-015', 'P-016', 'P-017'].includes(id)) return 'ST-06';
  return 'ST-01';
}
const VEHICULOS = [
  ...Array.from({ length: 60 }, (_, i) => {
    const id = `B-${pad(i + 1)}`;
    return { id, tipo: 'BICI', estacionId: estacionDe(id), estado: id === 'B-060' ? 'AVERIADO' : 'DISPONIBLE', bateria: null as number | null, reservable: true, marca: null as string | null };
  }),
  ...Array.from({ length: 20 }, (_, i) => {
    const n = i + 1;
    const id = `P-${pad(n)}`;
    const bateria: number = n <= 16 ? 100 - 4 * (n - 1) : ([20, 19, 10, 5][n - 17] as number);
    return { id, tipo: 'PATINETE', estacionId: estacionDe(id), estado: 'DISPONIBLE', bateria: bateria as number | null, reservable: bateria >= 20, marca: (bateria < 20 ? 'batería baja' : null) as string | null };
  }),
];

const FICHA_ST08 = {
  ...ESTACIONES[0],
  vehiculos: [
    { id: 'B-056', tipo: 'BICI', estacionId: 'ST-08', estado: 'DISPONIBLE', bateria: null },
    { id: 'B-057', tipo: 'BICI', estacionId: 'ST-08', estado: 'DISPONIBLE', bateria: null },
    { id: 'B-058', tipo: 'BICI', estacionId: 'ST-08', estado: 'DISPONIBLE', bateria: null },
    { id: 'B-059', tipo: 'BICI', estacionId: 'ST-08', estado: 'DISPONIBLE', bateria: null },
    { id: 'B-060', tipo: 'BICI', estacionId: 'ST-08', estado: 'AVERIADO', bateria: null },
    { id: 'P-019', tipo: 'PATINETE', estacionId: 'ST-08', estado: 'DISPONIBLE', bateria: 10 },
    { id: 'P-020', tipo: 'PATINETE', estacionId: 'ST-08', estado: 'DISPONIBLE', bateria: 5 },
  ],
};

const ok = (cuerpo: unknown) => ({ ok: true, status: 200, json: async () => cuerpo }) as Response;

function filtrarVehiculos(query: URLSearchParams) {
  const tipo = query.get('tipo');
  const estacionId = query.get('estacionId');
  const soloDisponibles = query.get('soloDisponibles') === 'true';
  const bateriaMin = query.get('bateriaMin');
  return VEHICULOS.filter(
    (v) =>
      (!tipo || v.tipo === tipo) &&
      (!estacionId || v.estacionId === estacionId) &&
      (!soloDisponibles || v.estado === 'DISPONIBLE') &&
      (bateriaMin === null || (v.bateria !== null && v.bateria >= Number(bateriaMin))),
  );
}

function mockFetch(estaciones: unknown = ESTACIONES) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url === '/api/estaciones') return ok(estaciones);
    if (url === '/api/estaciones/ST-08') return ok(FICHA_ST08);
    if (url === '/api/vehiculos' || url.startsWith('/api/vehiculos?')) {
      return ok(filtrarVehiculos(new URLSearchParams(url.split('?')[1] ?? '')));
    }
    throw new Error(`URL no prevista: ${url}`);
  });
}

const lastUrl = (spy: ReturnType<typeof mockFetch>) => String(spy.mock.calls.at(-1)?.[0]);
const filas = (lista: HTMLElement) => within(lista).getAllByRole('listitem');
const fila = (lista: HTMLElement, texto: string) => {
  const f = filas(lista).find((li) => within(li).queryByText(texto));
  if (!f) throw new Error(`No hay fila con ${texto}`);
  return f;
};
const ids = (lista: HTMLElement) => filas(lista).map((li) => li.querySelector('span')?.textContent);
const listaVehiculos = () => screen.getByRole('list', { name: 'Lista de vehículos' });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('[US-5] Pantalla de estaciones y vehículos', () => {
  it('[US-5] CA1 lista de estaciones con cifras', async () => {
    // GIVEN
    mockFetch();
    // WHEN
    render(<App />);
    const lista = await screen.findByRole('list', { name: 'Estaciones' });
    await waitFor(() => expect(within(lista).getAllByRole('listitem').length).toBe(8));
    // THEN
    const agora = within(fila(lista, 'Ágora'));
    expect(agora.getByText('Bicis 10')).toBeTruthy();
    expect(agora.getByText('Patinetes 4')).toBeTruthy();
    expect(agora.getByText('Docks libres 2')).toBeTruthy();
    expect(agora.getByText('NORMAL')).toBeTruthy();
    expect(agora.getByRole('button', { name: 'Ver' })).toBeTruthy();
  });

  it('[US-5] CA2 solo estaciones activas en la lista', async () => {
    // GIVEN
    mockFetch();
    // WHEN
    render(<App />);
    const lista = await screen.findByRole('list', { name: 'Estaciones' });
    await waitFor(() => expect(within(lista).getAllByRole('listitem').length).toBe(8));
    // THEN
    expect(within(lista).getAllByRole('listitem').length).toBe(8);
    expect(within(lista).getAllByRole('button', { name: 'Ver' }).length).toBe(8);
    expect(within(lista).queryByText('Cubos (en obras)')).toBeNull();
  });

  it('[US-5] CA3 semáforo de estación', async () => {
    // GIVEN
    mockFetch(ESTACIONES_CA3);
    // WHEN
    render(<App />);
    const lista = await screen.findByRole('list', { name: 'Estaciones' });
    await waitFor(() => expect(within(lista).getAllByRole('listitem').length).toBe(2));
    // THEN
    const llena = within(fila(lista, 'Estación Llena'));
    expect(llena.getByText('LLENA')).toBeTruthy();
    expect(llena.getByTestId('semaforo-indicador').getAttribute('data-semaforo')).toBe('LLENA');
    const vacia = within(fila(lista, 'Estación Vacía'));
    expect(vacia.getByText('VACIA')).toBeTruthy();
    expect(vacia.getByTestId('semaforo-indicador').getAttribute('data-semaforo')).toBe('VACIA');
  });

  it('[US-5] CA4 controles de filtro', async () => {
    // GIVEN
    mockFetch();
    // WHEN
    render(<App />);
    await waitFor(async () =>
      expect(within(screen.getByLabelText('Estación')).getAllByRole('option').length).toBe(9),
    );
    // THEN
    const opciones = (label: string) =>
      within(screen.getByLabelText(label)).getAllByRole('option').map((o) => o.textContent);
    expect(opciones('Tipo')).toEqual(['Todos', 'BICI', 'PATINETE']);
    expect(opciones('Estación')).toEqual([
      'Todas', 'Acceso Camino de Vera', 'Ágora', 'Área Deportiva', 'Biblioteca General', 'CPI', 'ETSA', 'ETSID', 'ETSINF',
    ]);
    expect((screen.getByLabelText('Batería ≥') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Solo disponibles') as HTMLInputElement).checked).toBe(false);
  });

  it('[US-5] CA5 filtrar por tipo y batería', async () => {
    // GIVEN
    const spy = mockFetch();
    render(<App />);
    await screen.findByRole('list', { name: 'Estaciones' });
    // WHEN
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'PATINETE' } });
    fireEvent.change(screen.getByLabelText('Batería ≥'), { target: { value: '20' } });
    // THEN
    await waitFor(() => expect(lastUrl(spy)).toBe('/api/vehiculos?tipo=PATINETE&bateriaMin=20'));
    await waitFor(() => expect(filas(listaVehiculos()).length).toBe(17));
    const lista = listaVehiculos();
    expect(ids(lista)).toEqual(Array.from({ length: 17 }, (_, i) => `P-${pad(i + 1)}`));
    for (const id of ['P-018', 'P-019', 'P-020']) expect(within(lista).queryByText(id)).toBeNull();
  });

  it('[US-5] CA6 filtrar por estación y solo disponibles', async () => {
    // GIVEN
    const spy = mockFetch();
    render(<App />);
    await screen.findByRole('list', { name: 'Estaciones' });
    await waitFor(() => expect(within(screen.getByLabelText('Estación')).getAllByRole('option').length).toBe(9));
    // WHEN
    fireEvent.change(screen.getByLabelText('Estación'), { target: { value: 'ST-08' } });
    fireEvent.click(screen.getByLabelText('Solo disponibles'));
    // THEN
    await waitFor(() => expect(lastUrl(spy)).toBe('/api/vehiculos?estacionId=ST-08&soloDisponibles=true'));
    await waitFor(() => expect(filas(listaVehiculos()).length).toBe(6));
    const lista = listaVehiculos();
    expect(ids(lista)).toEqual(['B-056', 'B-057', 'B-058', 'B-059', 'P-019', 'P-020']);
    expect(within(lista).queryByText('B-060')).toBeNull();
  });

  it('[US-5] CA7 botón Ver muestra la ficha', async () => {
    // GIVEN
    const spy = mockFetch();
    render(<App />);
    const lista = await screen.findByRole('list', { name: 'Estaciones' });
    await waitFor(() => expect(within(lista).getAllByRole('listitem').length).toBe(8));
    expect(screen.queryByRole('region', { name: 'Ficha de estación' })).toBeNull();
    // WHEN
    fireEvent.click(within(fila(lista, 'Acceso Camino de Vera')).getByRole('button', { name: 'Ver' }));
    // THEN
    const ficha = await screen.findByRole('region', { name: 'Ficha de estación' });
    expect(spy.mock.calls.map((c) => String(c[0]))).toContain('/api/estaciones/ST-08');
    const f = within(ficha);
    expect(f.getByText('Ficha: Acceso Camino de Vera')).toBeTruthy();
    expect(f.getByText('Bicis 4')).toBeTruthy();
    expect(f.getByText('Patinetes 2')).toBeTruthy();
    expect(f.getByText('Docks libres 9')).toBeTruthy();
    const vehiculos = f.getByRole('list', { name: 'Vehículos de la ficha' });
    expect(ids(vehiculos)).toEqual(['B-056', 'B-057', 'B-058', 'B-059', 'B-060', 'P-019', 'P-020']);
  });

  it('[US-5] CA8 marca batería baja', async () => {
    // GIVEN
    const spy = mockFetch();
    render(<App />);
    await screen.findByRole('list', { name: 'Estaciones' });
    await waitFor(() => expect(within(screen.getByLabelText('Estación')).getAllByRole('option').length).toBe(9));
    // WHEN
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'PATINETE' } });
    fireEvent.change(screen.getByLabelText('Estación'), { target: { value: 'ST-07' } });
    // THEN
    await waitFor(() => expect(lastUrl(spy)).toBe('/api/vehiculos?tipo=PATINETE&estacionId=ST-07'));
    await waitFor(() => expect(ids(listaVehiculos())).toEqual(['P-018']));
    expect(within(fila(listaVehiculos(), 'P-018')).getByText('batería baja')).toBeTruthy();
    // WHEN
    fireEvent.change(screen.getByLabelText('Estación'), { target: { value: 'ST-06' } });
    // THEN
    await waitFor(() => expect(lastUrl(spy)).toBe('/api/vehiculos?tipo=PATINETE&estacionId=ST-06'));
    await waitFor(() => expect(ids(listaVehiculos())).toEqual(['P-015', 'P-016', 'P-017']));
    expect(within(fila(listaVehiculos(), 'P-017')).queryByText('batería baja')).toBeNull();
  });

  it('[US-5] CA9 patinete con batería baja visible aunque no reservable', async () => {
    // GIVEN
    const spy = mockFetch();
    render(<App />);
    await screen.findByRole('list', { name: 'Estaciones' });
    // WHEN
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'PATINETE' } });
    // THEN
    await waitFor(() => expect(lastUrl(spy)).toBe('/api/vehiculos?tipo=PATINETE'));
    await waitFor(() => expect(filas(listaVehiculos()).length).toBe(20));
    expect(within(fila(listaVehiculos(), 'P-020')).getByText('batería baja')).toBeTruthy();
    expect(within(fila(listaVehiculos(), 'P-001')).queryByText('batería baja')).toBeNull();
  });

  it('[US-5] CA10 error al cargar estaciones', async () => {
    // GIVEN: fetch rechaza
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    // WHEN
    render(<App />);
    // THEN
    expect((await screen.findByRole('alert')).textContent).toBe('No se pudieron cargar las estaciones');
    expect(screen.queryAllByRole('button', { name: 'Ver' }).length).toBe(0);
    expect(screen.getByRole('heading', { name: 'BiciCampus' })).toBeTruthy();
    cleanup();
    vi.restoreAllMocks();

    // GIVEN: /api/estaciones responde 500
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/estaciones') return { ok: false, status: 500, json: async () => ({}) } as Response;
      if (url === '/api/vehiculos') return ok(VEHICULOS);
      throw new Error(`URL no prevista: ${url}`);
    });
    // WHEN
    render(<App />);
    // THEN
    expect((await screen.findByRole('alert')).textContent).toBe('No se pudieron cargar las estaciones');
    expect(screen.queryAllByRole('button', { name: 'Ver' }).length).toBe(0);
    expect(screen.getByRole('heading', { name: 'BiciCampus' })).toBeTruthy();
    cleanup();
    vi.restoreAllMocks();

    // GIVEN: control con la semilla
    mockFetch();
    // WHEN
    render(<App />);
    await waitFor(async () => expect(within(await screen.findByRole('list', { name: 'Estaciones' })).getAllByRole('listitem').length).toBe(8));
    // THEN
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
