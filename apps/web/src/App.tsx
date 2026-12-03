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

// Clase de la etiqueta del semáforo (index.css); el punto de color va por data-semaforo.
const ETIQUETA_SEMAFORO: Record<string, string> = { LLENA: 'error', VACIA: 'aviso', NORMAL: 'ok' };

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
      <div className="filtros">
        <label>
          Usuario de demo{' '}
          <select defaultValue="">
            <option value="">Selecciona un usuario</option>
          </select>
        </label>
      </div>

      {errorEstaciones && (
        <p role="alert" className="alerta">
          No se pudieron cargar las estaciones
        </p>
      )}

      <section className="panel">
        <h2>Estaciones</h2>
        <ul aria-label="Estaciones" className="lista">
          {estaciones.map((e) => (
            <li key={e.id} className="fila">
              <span>{e.nombre}</span>
              <span className="cifra">{`Bicis ${e.bicisDisponibles}`}</span>
              <span className="cifra">{`Patinetes ${e.patinetesDisponibles}`}</span>
              <span className="cifra">{`Docks libres ${e.docksLibres}`}</span>
              <span className={`etiqueta ${ETIQUETA_SEMAFORO[e.semaforo] ?? ''}`}>{e.semaforo}</span>
              <span data-testid="semaforo-indicador" data-semaforo={e.semaforo} aria-hidden="true">
                ●
              </span>
              <button className="boton" onClick={() => verFicha(e.id)}>
                Ver
              </button>
            </li>
          ))}
        </ul>
      </section>

      {ficha && (
        <section aria-label="Ficha de estación" className="panel">
          <h2>{`Ficha: ${ficha.nombre}`}</h2>
          <div className="fila">
            <span className="cifra">{`Bicis ${ficha.bicisDisponibles}`}</span>
            <span className="cifra">{`Patinetes ${ficha.patinetesDisponibles}`}</span>
            <span className="cifra">{`Docks libres ${ficha.docksLibres}`}</span>
          </div>
          <ul aria-label="Vehículos de la ficha" className="lista">
            {ficha.vehiculos.map((v) => (
              <li key={v.id} className="fila">
                <span>{v.id}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel">
        <h2>Vehículos</h2>
        <div className="filtros">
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
            <input type="number" min={0} max={100} value={bateriaMin} onChange={(e) => setBateriaMin(e.target.value)} />
          </label>
          <label>
            <input
              type="checkbox"
              checked={soloDisponibles}
              onChange={(e) => setSoloDisponibles(e.target.checked)}
            />{' '}
            Solo disponibles
          </label>
        </div>
        <ul aria-label="Lista de vehículos" className="lista">
          {vehiculos.map((v) => (
            <li key={v.id} className="fila">
              <span>{v.id}</span>
              <span className="cifra">{v.tipo}</span>
              <span className="etiqueta">{v.estado}</span>
              {v.tipo === 'PATINETE' && <span className="cifra">{`Batería ${v.bateria} %`}</span>}
              {v.marca !== null && <span className="etiqueta aviso">batería baja</span>}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
