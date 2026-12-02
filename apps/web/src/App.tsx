import { useEffect, useState } from 'react';

type Estacion = {
  id: string;
  nombre: string;
  bicisDisponibles: number;
  patinetesDisponibles: number;
  docksLibres: number;
  semaforo: string;
};

type Vehiculo = {
  id: string;
  tipo: string;
  estacionId: string;
  estado: string;
  bateria: number | null;
  marca: string | null;
};

type Ficha = Estacion & { vehiculos: Vehiculo[] };

// El color del indicador de semáforo; el texto de al lado da la misma información.
const COLOR_SEMAFORO: Record<string, string> = { LLENA: '#c0392b', VACIA: '#5d6d7e', NORMAL: '#1e8449' };

const getJson = <T,>(url: string): Promise<T> =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<T>;
  });

export function App() {
  const [estaciones, setEstaciones] = useState<Estacion[]>([]);
  const [errorEstaciones, setErrorEstaciones] = useState(false);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [tipo, setTipo] = useState('');
  const [estacionId, setEstacionId] = useState('');
  const [soloDisponibles, setSoloDisponibles] = useState(false);
  const [bateriaMin, setBateriaMin] = useState('');
  const [ficha, setFicha] = useState<Ficha | null>(null);

  useEffect(() => {
    getJson<Estacion[]>('/api/estaciones')
      .then(setEstaciones)
      .catch(() => setErrorEstaciones(true));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (tipo) params.set('tipo', tipo);
    if (estacionId) params.set('estacionId', estacionId);
    if (soloDisponibles) params.set('soloDisponibles', 'true');
    if (bateriaMin) params.set('bateriaMin', bateriaMin);
    const qs = params.toString();
    let cancelled = false;
    // shortcut: un fallo de vehículos deja la lista vacía sin mensaje (fuera de alcance de US-5)
    getJson<Vehiculo[]>(qs ? `/api/vehiculos?${qs}` : '/api/vehiculos')
      .then((d) => {
        if (!cancelled) setVehiculos(d);
      })
      .catch(() => {
        if (!cancelled) setVehiculos([]);
      });
    return () => {
      cancelled = true;
    };
  }, [tipo, estacionId, soloDisponibles, bateriaMin]);

  function verFicha(id: string) {
    // shortcut: un fallo de la ficha la oculta sin mensaje (fuera de alcance de US-5)
    getJson<Ficha>(`/api/estaciones/${id}`)
      .then(setFicha)
      .catch(() => setFicha(null));
  }

  return (
    <main>
      <h1>BiciCampus</h1>
      <label>
        Usuario de demo{' '}
        <select defaultValue="">
          <option value="">Selecciona un usuario</option>
        </select>
      </label>

      {errorEstaciones && <p role="alert">No se pudieron cargar las estaciones</p>}

      <ul aria-label="Estaciones">
        {estaciones.map((e) => (
          <li key={e.id}>
            <span>{e.nombre}</span>
            <span>{`Bicis ${e.bicisDisponibles}`}</span>
            <span>{`Patinetes ${e.patinetesDisponibles}`}</span>
            <span>{`Docks libres ${e.docksLibres}`}</span>
            <span>{e.semaforo}</span>
            <span
              data-testid="semaforo-indicador"
              data-semaforo={e.semaforo}
              style={{ color: COLOR_SEMAFORO[e.semaforo] }}
              aria-hidden="true"
            >
              ●
            </span>
            <button onClick={() => verFicha(e.id)}>Ver</button>
          </li>
        ))}
      </ul>

      <section>
        <label>
          Tipo{' '}
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos</option>
            <option value="BICI">BICI</option>
            <option value="PATINETE">PATINETE</option>
          </select>
        </label>
        <label>
          Estación{' '}
          <select value={estacionId} onChange={(e) => setEstacionId(e.target.value)}>
            <option value="">Todas</option>
            {estaciones.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
        </label>
        <label>
          Batería ≥{' '}
          <input
            type="number"
            min={0}
            max={100}
            value={bateriaMin}
            onChange={(e) => setBateriaMin(e.target.value)}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={soloDisponibles}
            onChange={(e) => setSoloDisponibles(e.target.checked)}
          />{' '}
          Solo disponibles
        </label>

        <h2>Vehículos</h2>
        <ul aria-label="Lista de vehículos">
          {vehiculos.map((v) => (
            <li key={v.id}>
              <span>{v.id}</span>
              <span>{v.tipo}</span>
              <span>{v.estado}</span>
              {v.tipo === 'PATINETE' && <span>{`Batería ${v.bateria} %`}</span>}
              {v.marca !== null && <span>batería baja</span>}
            </li>
          ))}
        </ul>
      </section>

      {ficha && (
        <section aria-label="Ficha de estación">
          <h2>{`Ficha: ${ficha.nombre}`}</h2>
          <span>{`Bicis ${ficha.bicisDisponibles}`}</span>
          <span>{`Patinetes ${ficha.patinetesDisponibles}`}</span>
          <span>{`Docks libres ${ficha.docksLibres}`}</span>
          <ul aria-label="Vehículos de la ficha">
            {ficha.vehiculos.map((v) => (
              <li key={v.id}>
                <span>{v.id}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
