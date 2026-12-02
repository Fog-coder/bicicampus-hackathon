---
name: implement-web
description: Patrones de código del proyecto para implementar una historia de UI contra tests ya escritos con @testing-library/react. Úsala siempre antes de escribir código en apps/web/src.
---

# Implementar la UI

Hermana de `implement-api`. Los tests están en `apps/web/src/test/<épica>-us-<n>.test.tsx` (Vitest + `jsdom` + `@testing-library/react`); la spec y el `design.md` dicen qué se renderiza y qué peticiones se hacen.

## 1. Dónde va cada cosa

- `apps/web/src/App.tsx`: componente raíz (`<App />`). Los tests renderizan lo que diga `## Interfaz y datos de prueba` del `design.md`; por defecto, `<App />`.
- `apps/web/src/index.css`: estilos base ya hechos (§7b). Solo se le añade una regla si falta una clase.
- `apps/web/src/components/<Tema>.tsx`: componentes de vista que el design nombre.
- `apps/web/src/api.ts` (o similar): funciones `fetch` tipadas, si hay más de una vista que las use.
- Nunca en `apps/web/src/test/`: ahí solo escribe `test-creator`.

## 2. Reglas obligatorias (`docs/epicas/E0.md` y `CLAUDE.md`)

- React + TypeScript estricto: sin `any`. Tipa las respuestas JSON con los contratos del `design.md`.
- Sin librerías nuevas de UI ni CSS externos: los estilos ya están en `apps/web/src/index.css` (ver §7b).
- Textos en castellano.
- Fuera de alcance: mapa, GPS, tiempo real e IA. Una lista o tabla con cifras basta.

## 3. Datos de la API

Solo `fetch('/api/...')` (el proxy de Vite lo lleva a `:3001`), con los endpoints y contratos de `spec.md` + `design.md`. Estados que se muestran siempre: cargando, vacío y error.

```tsx
type Estacion = { id: string; nombre: string; docksLibres: number };

const [estaciones, setEstaciones] = useState<Estacion[] | null>(null);
const [error, setError] = useState<string | null>(null);
useEffect(() => {
  fetch('/api/estaciones')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d: Estacion[]) => setEstaciones(d))
    .catch(() => setError('No se pudieron cargar las estaciones'));
}, []);
```

## 4. Usuario de demo

Sin login, JWT ni OAuth. Un `<select>` con `<label>Usuario de demo</label>` y los usuarios semilla de `E0.md`:

| id | nombre | rol |
|---|---|---|
| u1 | Laia Ferrer | USUARIO |
| u2 | Marc Soler | USUARIO |
| u3 | Nerea Climent | USUARIO |
| u4 | Pau Gisbert | OPERARIO |
| u5 | Joan Martí | GESTOR |

Si la API necesita saber quién actúa, usa la cabecera o el campo que fije el `design.md`; no inventes otro.

## 5. Errores de negocio

La API responde 409 o 422 con `{ code, message }`. Muéstralo en un contenedor con `role="alert"`, con el `message` visible y, si el design lo pide, el `code`. No traduzcas ni cambies el `code`: es contrato.

```tsx
if (!r.ok) {
  const e = (await r.json()) as { code: string; message: string };
  setError(`${e.message} (${e.code})`);
}
// ...
{error && <p role="alert" className="alerta">{error}</p>}
```

## 6. Importes

Llegan en céntimos enteros y se muestran en euros con coma decimal: `250` → `2,50 €`.

```ts
const euros = (c: number) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
```

## 7. Accesibilidad y responsive

- Cada control con `<label>` asociado (envolvente o `htmlFor`/`id`).
- Roles semánticos: `button` para acciones, `heading` (`h1`/`h2`) para títulos, `table` para datos tabulares, `alert` para errores.
- Contraste suficiente (texto oscuro sobre fondo claro, sin color como única señal).
- Responsive: lo dan las clases de §7b (`flex-wrap`, `grid`); no pongas anchos fijos.
- Los tests buscan por rol, label y texto: usa exactamente los textos del `design.md`.

## 7b. Estilo (barato: solo clases ya hechas)

El diseño está decidido en `apps/web/src/index.css`, importado en `main.tsx`. No diseñes: pon a cada elemento visible su clase.

| Elemento | Clase |
|---|---|
| Cada bloque de la pantalla (lista, ficha, formulario) | `<section className="panel">` con su `<h2>` |
| Fila de filtros o de campos de formulario | `className="filtros"` (cada control dentro de su `<label>`) |
| Lista de elementos y cada elemento | `<ul className="lista">` y `<li className="fila">`; el primer hijo es el nombre o id |
| Número con su texto (`Bicis 10`, `2,50 €`) | `<span className="cifra">` |
| Estado o marca corta (`NORMAL`, `batería baja`, bono) | `<span className="etiqueta ok\|aviso\|error">` (verde bien, ámbar atención, rojo problema) |
| Botón secundario / acción principal | `className="boton"` / `className="boton-primario"` |
| Error de negocio o de carga | `<p role="alert" className="alerta">` |

- Orden de la pantalla: título, filtros o formulario, resultado (lista), detalle (ficha) justo debajo de lo que lo abre.
- Prohibido: `style={{…}}`, colores o tamaños sueltos en el componente, otro fichero `.css`.
- Si de verdad falta una clase, añade UNA regla corta a `index.css` con un comentario de para qué es; no reescribas las existentes.
- Las clases no cambian textos ni roles: los tests siguen buscando lo mismo.

## 8. Cómo iterar

1. `npx vitest run --root apps/web src/test/<fichero>` (desde la raíz, sin `--root` falla con `document is not defined`: el entorno `jsdom` está en `apps/web/vite.config.ts`).
2. Lee el primer fallo y arregla lo mínimo.
3. Repite hasta 5 veces como máximo. Si sigue fallando, PARA y devuelve el error.
4. Al terminar: `npx tsc -p apps/web/tsconfig.json --noEmit`.

## 9. Prohibido

- Tocar tests o specs.
- `any`.
- Dependencias nuevas.
- Código que ningún test pide.
