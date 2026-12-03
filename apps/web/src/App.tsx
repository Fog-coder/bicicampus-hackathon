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

type FichaEstacion = Estacion & { vehiculos: Vehiculo[] };

// Contrato del Prestamo que devuelve la API (design.md de US-11).
type Prestamo = {
  id: string;
  codigo: string;
  vehiculoId: string;
  usuarioId: string;
  estacionOrigenId: string;
  estacionDestinoId: string | null;
  inicio: string;
  fin: string | null;
  minutos: number | null;
  estado: string;
  excedido: boolean;
};

type FichaVehiculo = { vehiculo: Vehiculo; estado: string };

type Incidencia = {
  id: string;
  vehiculoId: string;
  usuarioId: string;
  tipo: string;
  gravedad: 'GRAVE' | 'LEVE';
  descripcion: string;
  estado: string;
  creadaEn: string;
  resueltaEn: string | null;
};

const ETIQUETA_TIPO_INCIDENCIA: Record<string, string> = {
  FRENOS: 'Frenos',
  PINCHAZO: 'Pinchazo',
  BATERIA: 'Batería',
  LUCES: 'Luces',
  CADENA: 'Cadena',
  OTRO: 'Otro',
};

// Usuarios semilla de E0 (usuario de demo, sin login).
const USUARIOS: { id: string; nombre: string; rol: 'USUARIO' | 'OPERARIO' | 'GESTOR' }[] = [
  { id: 'u1', nombre: 'Laia Ferrer', rol: 'USUARIO' },
  { id: 'u2', nombre: 'Marc Soler', rol: 'USUARIO' },
  { id: 'u3', nombre: 'Nerea Climent', rol: 'USUARIO' },
  { id: 'u4', nombre: 'Pau Gisbert', rol: 'OPERARIO' },
  { id: 'u5', nombre: 'Joan Martí', rol: 'GESTOR' },
];

// Clase de la etiqueta del semáforo (index.css); el punto de color va por data-semaforo.
const ETIQUETA_SEMAFORO: Record<string, string> = { LLENA: 'error', VACIA: 'aviso', NORMAL: 'ok' };

const TIPO_VEHICULO: Record<string, string> = { BICI: 'Bici', PATINETE: 'Patinete' };

const MENSAJE_BATERIA = 'Este patinete no tiene batería suficiente (BATERIA_INSUFICIENTE)';

const getJson = <T,>(url: string): Promise<T> =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<T>;
  });

// Texto del error de negocio: BATERIA_INSUFICIENTE tiene texto propio; el resto, "<message> (<code>)" o "<code>".
async function textoError(r: Response): Promise<string | null> {
  const cuerpo = (await r.json()) as { code?: string; message?: string } | null;
  if (!cuerpo?.code) return null;
  if (cuerpo.code === 'BATERIA_INSUFICIENTE') return MENSAJE_BATERIA;
  return cuerpo.message ? `${cuerpo.message} (${cuerpo.code})` : cuerpo.code;
}

// HH:MM:SS a partir de milisegundos (segundos enteros hacia abajo, mínimo 00:00:00).
export function formatearDuracion(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(Math.floor(total / 3600))}:${dos(Math.floor((total % 3600) / 60))}:${dos(total % 60)}`;
}

function tituloFicha(v: Vehiculo, nombreEstacion: string): string {
  const base = `${v.id} · ${TIPO_VEHICULO[v.tipo] ?? v.tipo} · ${nombreEstacion}`;
  return v.bateria === null ? base : `${base} · batería ${v.bateria} %`;
}

function Cronometro({ inicio }: { inicio: string }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="cifra" data-testid="cronometro">
      {formatearDuracion(ahora - Date.parse(inicio))}
    </span>
  );
}

export function App() {
  const [estaciones, setEstaciones] = useState<Estacion[]>([]);
  const [errorEstaciones, setErrorEstaciones] = useState(false);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [tipo, setTipo] = useState('');
  const [estacionId, setEstacionId] = useState('');
  const [soloDisponibles, setSoloDisponibles] = useState(false);
  const [bateriaMin, setBateriaMin] = useState('');
  const [ficha, setFicha] = useState<FichaEstacion | null>(null);
  const [usuario, setUsuario] = useState('u1');
  const [prestamo, setPrestamo] = useState<Prestamo | null>(null);
  const [destinoElegido, setDestinoElegido] = useState<string | null>(null);
  const [fichaVehiculo, setFichaVehiculo] = useState<FichaVehiculo | null>(null);
  const [errorFicha, setErrorFicha] = useState<string | null>(null);
  const [errorPrestamo, setErrorPrestamo] = useState<string | null>(null);
  const [incidencias, setIncidencias] = useState<Incidencia[]>([]);
  const [errorCola, setErrorCola] = useState<string | null>(null);

  const esOperario = USUARIOS.find((u) => u.id === usuario)?.rol === 'OPERARIO';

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

  // Préstamo en curso del usuario de demo: al montar y al cambiar de usuario (US-11).
  useEffect(() => {
    let cancelled = false;
    fetch('/api/prestamos/en-curso', { headers: { 'X-Usuario-Id': usuario } })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<{ prestamo: Prestamo | null }>;
      })
      .then((d) => {
        if (!cancelled) setPrestamo(d.prestamo);
      })
      .catch(() => {
        if (!cancelled) setPrestamo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [usuario]);

  // Cola del operario (US-29): solo existe y se pide con un usuario de rol OPERARIO.
  useEffect(() => {
    if (!esOperario) return;
    let cancelled = false;
    setIncidencias([]);
    setErrorCola(null);
    fetch('/api/incidencias?estado=ABIERTA', { headers: { 'X-Usuario-Id': usuario } })
      .then(async (r) => {
        if (!r.ok) {
          const texto = await textoError(r);
          if (!cancelled) setErrorCola(texto);
          return;
        }
        const d = (await r.json()) as Incidencia[];
        if (!cancelled) setIncidencias(d);
      })
      .catch(() => {
        // Fallo de red o respuesta sin código: lista vacía sin mensaje (fuera de alcance de US-29)
      });
    return () => {
      cancelled = true;
    };
  }, [usuario, esOperario]);

  function verFicha(id: string) {
    // shortcut: un fallo de la ficha la oculta sin mensaje (fuera de alcance de US-5)
    getJson<FichaEstacion>(`/api/estaciones/${id}`)
      .then(setFicha)
      .catch(() => setFicha(null));
  }

  function cambiarUsuario(id: string) {
    setUsuario(id);
    setPrestamo(null);
    setErrorPrestamo(null);
    setDestinoElegido(null);
  }

  function abrirFicha(v: Vehiculo) {
    setErrorFicha(null);
    setFichaVehiculo({ vehiculo: v, estado: v.estado });
  }

  async function reservar(v: Vehiculo) {
    setErrorFicha(null);
    try {
      const r = await fetch(`/api/vehiculos/${v.id}/reservar`, {
        method: 'POST',
        headers: { 'X-Usuario-Id': usuario },
      });
      if (r.ok) setFichaVehiculo((f) => (f && f.vehiculo.id === v.id ? { ...f, estado: 'RESERVADO' } : f));
      else setErrorFicha(await textoError(r));
    } catch {
      // Fallo de red o respuesta sin código: sin mensaje (fuera de alcance de US-11)
    }
  }

  async function desbloquear(v: Vehiculo) {
    setErrorFicha(null);
    try {
      const r = await fetch(`/api/vehiculos/${v.id}/desbloquear`, {
        method: 'POST',
        headers: { 'X-Usuario-Id': usuario },
      });
      if (r.ok) {
        setPrestamo((await r.json()) as Prestamo);
        setDestinoElegido(null);
        setErrorPrestamo(null);
        setFichaVehiculo(null);
      } else {
        setErrorFicha(await textoError(r));
      }
    } catch {
      // Fallo de red o respuesta sin código: sin mensaje (fuera de alcance de US-11)
    }
  }

  async function devolver(p: Prestamo, estacionDevolucion: string) {
    setErrorPrestamo(null);
    try {
      const r = await fetch(`/api/prestamos/${p.id}/devolver`, {
        method: 'POST',
        headers: { 'X-Usuario-Id': usuario, 'Content-Type': 'application/json' },
        body: JSON.stringify({ estacionId: estacionDevolucion }),
      });
      if (r.ok) setPrestamo(null);
      else setErrorPrestamo(await textoError(r));
    } catch {
      // Fallo de red o respuesta sin código: sin mensaje (fuera de alcance de US-11)
    }
  }

  const nombreEstacion = (id: string) => estaciones.find((e) => e.id === id)?.nombre ?? id;
  // Por defecto, la primera estación de la API (sin opción vacía).
  const destino = destinoElegido ?? estaciones[0]?.id ?? '';

  return (
    <main>
      <h1>BiciCampus</h1>
      <div className="filtros">
        <label>
          Usuario de demo{' '}
          <select value={usuario} onChange={(e) => cambiarUsuario(e.target.value)}>
            {USUARIOS.map((u) => (
              <option key={u.id} value={u.id}>
                {`${u.nombre} (${u.id})`}
              </option>
            ))}
          </select>
        </label>
      </div>

      {prestamo && (
        <section aria-label="Tu préstamo" className="panel">
          <h2>{`Tu préstamo ${prestamo.codigo}`}</h2>
          <p>{`${prestamo.vehiculoId} · desde ${nombreEstacion(prestamo.estacionOrigenId)}`}</p>
          <p>
            <Cronometro key={prestamo.id} inicio={prestamo.inicio} />
          </p>
          <div className="filtros">
            <label>
              Devolver en{' '}
              <select value={destino} onChange={(e) => setDestinoElegido(e.target.value)}>
                {estaciones.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
              </select>
            </label>
            <button className="boton-primario" onClick={() => devolver(prestamo, destino)}>
              Devolver
            </button>
          </div>
          {errorPrestamo && (
            <p role="alert" className="alerta">
              {errorPrestamo}
            </p>
          )}
        </section>
      )}

      {esOperario && (
        <section aria-label="Cola del operario" className="panel">
          <h2>Cola del operario</h2>
          {errorCola && (
            <p role="alert" className="alerta">
              {errorCola}
            </p>
          )}
          {incidencias.length === 0 && !errorCola && <p>No hay incidencias abiertas</p>}
          <ul aria-label="Cola de incidencias" className="lista">
            {incidencias.map((i) => (
              <li key={i.id} className="fila">
                <span className={`etiqueta ${i.gravedad === 'GRAVE' ? 'error' : 'aviso'}`}>{i.gravedad}</span>
                <span className="cifra">{i.vehiculoId}</span>
                <span>{ETIQUETA_TIPO_INCIDENCIA[i.tipo] ?? i.tipo}</span>
                <span>{`"${i.descripcion}"`}</span>
                <span className="etiqueta">{i.estado}</span>
                <button className="boton">Tomar</button>
              </li>
            ))}
          </ul>
        </section>
      )}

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
              <button className="boton" onClick={() => abrirFicha(v)}>
                Ficha
              </button>
            </li>
          ))}
        </ul>
      </section>

      {fichaVehiculo && (
        <section aria-label="Ficha de vehículo" className="panel">
          <h2>{tituloFicha(fichaVehiculo.vehiculo, nombreEstacion(fichaVehiculo.vehiculo.estacionId))}</h2>
          <p>
            <span className="etiqueta">{fichaVehiculo.estado}</span>
          </p>
          <div className="filtros">
            <button className="boton" onClick={() => reservar(fichaVehiculo.vehiculo)}>
              Reservar 10 min
            </button>
            <button className="boton-primario" onClick={() => desbloquear(fichaVehiculo.vehiculo)}>
              Desbloquear
            </button>
          </div>
          {errorFicha && (
            <p role="alert" className="alerta">
              {errorFicha}
            </p>
          )}
        </section>
      )}
    </main>
  );
}
