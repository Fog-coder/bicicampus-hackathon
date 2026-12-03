# Pitch BiciCampus · 5 min + 4 min de preguntas

Borrador basado en [`Pitch 5 minuti sistemi agentici.md`](Pitch%205%20minuti%20sistemi%20agentici.md) (investigación sobre pitches de sistemas agénticos) y en `docs/evidencias/`.

**Idea central:** el jurado puntúa el sistema de agentes (60 %), no la app (15 %). El protagonista del pitch es `/ciclo`; BiciCampus es la prueba de que funciona.

**Regla de oro:** las cifras del pitch tienen que coincidir con las del repo. Todas las cifras de abajo salen de `main` a las 16:30 del día 3. **Recalculadlas después de congelar el código (17:30)** con el bloque del final.

## Guion minuto a minuto

| Tiempo | Bloque | En pantalla | Quién |
|---|---|---|---|
| 0:00–0:30 | Gancho y frase-identidad | Diapositiva 1 | Persona A |
| 0:30–1:00 | El problema que resuelve el diseño | Diapositiva 2: el diagrama de `/ciclo` | Persona A |
| 1:00–2:45 | Demo: una historia de punta a punta + el momento «wow» | Vídeo/artefactos de `/ciclo` y la app en vivo | Persona B habla, C maneja |
| 2:45–3:30 | Cambios de requisitos (CR1, CR2) | Diapositiva 3 | Persona B |
| 3:30–4:30 | Guardarraíles, modelos y coste | Diapositiva 4: cifras | Persona C |
| 4:30–5:00 | Cierre: 3 ideas para recordar | Diapositiva 5 | Persona A |

### 0:00–0:30 · Gancho

> «En tres días, ninguno de nosotros ha escrito el código de BiciCampus. Lo ha escrito un equipo de seis agentes. Nosotros hemos hecho de jefes de proyecto: aprobar historias, aprobar specs y fusionar PR.
> Con un comando, `/ciclo`, una épica se convierte en issues, specs, tests, código y una PR revisada. Unos 1,40 dólares por historia.»

Por qué: el jurado decide mucho en los primeros 30 s. Primero *qué es y para quién*, sin contexto previo.

### 0:30–1:00 · El problema que resuelve el diseño

> «Un agente que programa rápido es fácil. Lo difícil es que lo que construye sea lo que se pidió. El peor caso es que tests y código estén mal de la misma forma: todo en verde y todo mal.
> Por eso nuestro sistema tiene tres reglas: la spec manda, los tests se escriben y se revisan antes que el código, y nadie se aprueba a sí mismo.»

Diapositiva 2: el diagrama de `sistema-agentes.md` simplificado a una fila: story-creator → 👤 → story-publisher → spec-creator → 👤 → test-creator → code-reviewer (tests) → code-writer → code-reviewer (código) → PR → 👤 merge. Sonnet en azul, Haiku en verde. Este mismo dibujo es el que se «ilumina» en la demo.

### 1:00–2:45 · Demo (técnica «cocina de televisión»)

Un ciclo real dura más que el pitch. No se lanza `/ciclo` en directo: se enseña uno ya hecho, diciendo que lo es, y en directo solo lo que no puede fallar.

1. **(1:00–1:50) Una historia recorre el ciclo: US-21 «Limitar el cobro al tope diario».** Vídeo grabado del `/ciclo` o capturas de sus artefactos, con el rótulo «grabación de un ciclo real · x4» si está acelerado. Se ven: historia con Gherkin → puerta 1 → issue → spec → puerta 2 → tests.
2. **(1:50–2:20) El momento «wow»: el revisor pilla un test inútil antes de que exista código.** Abrir `docs/trabajo/revisiones/US-21-tests-v1.md`:
   > «VEREDICTO: WRONG OR AMBIGUOUS SPEC … el escenario CA3 pasa sin código.»
   >
   > «code-reviewer ejecutó los tests *antes* de que hubiera código. CA3 pasaba en verde sin implementar nada, así que no probaba el tope. No lo devolvió al programador: lo devolvió al primer eslabón roto, la spec. Se añadió un caso positivo y en la v2 los tests ya fallaban como debían.»
3. **(2:20–2:45) Trazabilidad en vivo** (instantáneo y determinista):
   ```bash
   git grep -n "US-1\] CA2"
   ```
   Aparecen la spec y el test con el mismo id. Cambiar a la app (`npm run dev` ya arrancado): Ágora muestra **10 bicis, 4 patinetes, 2 docks libres**. «La cifra de la épica es la del criterio, la de la spec, la del test y la de la pantalla.»

**Plan B:** si la app o la red fallan, decir «os lo enseño grabado» y pasar al vídeo de respaldo (pestaña ya abierta). No pedir perdón.

### 2:45–3:30 · Cambios de requisitos

> «A las 17:45 del día 2 llegó CR1. No construimos otro sistema: `/ciclo CR1` pasó por los mismos agentes y las mismas puertas. Lo único que cambia es que spec-creator modifica la spec existente con un delta en vez de crear otra.»

Diapositiva 3 con CR1:
- US-12 (nueva, spec `zonas`), US-13 (modifica US-9) y US-14 (modifica US-1, US-6 y US-7: un change, tres specs).
- Un test quedó obsoleto (`[US-9] CA10`) y se retiró de forma explícita, sustituido por `[US-13] CA11`.
- Coste: 1,05 $ + 1,54 $ + 0,93 $, más ~0,49 $ para crear y publicar las historias.

**CR2: decir la verdad.** Si a las 17:30 no está en `main`, decirlo: «CR2 entró por el mismo comando; llegamos hasta X». Exagerar resta más que admitir un límite.

### 3:30–4:30 · Guardarraíles, modelos y coste

Diapositiva 4, tres columnas:

- **Guardarraíles**
  - Tres puertas humanas: historias, spec y merge.
  - Máximo 2 vueltas por bucle; si se supera, el ciclo se para y pide ayuda.
  - Hook que impide a test-creator escribir fuera de las carpetas de tests (`.claude/guards/test-creator-scope.js`).
  - Hook de presupuesto (`budget.js`).
- **Una lección real:** «En US-5, code-reviewer abrió una PR sin pedir confirmación, aunque `CLAUDE.md` lo prohibía. Aprendimos que un guardarraíl escrito en el prompt no basta: la confirmación tiene que estar en los permisos.»
- **Modelo según la tarea**
  - Sonnet para razonar: historias, spec y tests.
  - Haiku para lo acotado: publicar, implementar contra tests ya revisados y revisar con una lista cerrada.
  - Opus, nunca.
  - El revisor pasó de Sonnet a Haiku: la historia bajó de 1,62 $ a 1,30–1,49 $.
- **Coste:** «18,88 $ medidos para 18 historias. Es una cota, no una cifra exacta: el contador se reinició varias veces y lo documentamos en `coste-por-epica.md`.»

### 4:30–5:00 · Cierre

> «Tres ideas: la spec manda, nadie se aprueba a sí mismo, y un cambio de requisitos no necesita otro sistema.
> Somos [nombres]: cada uno diseñó [agente/skill]. Todo está en `main` y en `docs/evidencias/`.»

Criterio G: el jurado mira quién diseñó qué agente. **Completar** con la persona responsable de cada agente.

## Cifras del pitch y de dónde salen

| Cifra (16:30, día 3) | Fuente |
|---|---|
| 6 subagentes + orquestador `/ciclo` | `.claude/agents/`, `.claude/commands/ciclo.md` |
| 3 puertas humanas, máximo 2 vueltas | `docs/evidencias/sistema-agentes.md` |
| 18 historias en `main` (E1 5/5, E2 6/6, CR1 3, E3 3/7, E4 1/7) | `git log`, `coste-por-epica.md` |
| 175 tests, 13 specs, 46 informes de revisión | recuento de abajo |
| ~1,40 $ por historia (E1: 7,01 $ / 5) | `coste.md` |
| 18,88 $ medidos (cota) | `coste-por-epica.md` |
| Revisor en Haiku: 1,62 $ → 1,30–1,49 $ | `coste.md` |
| E1: 6 vueltas de spec, 3 de tests, 1 de código | `coste.md` |

Recalcular después de las 17:30:

```bash
git fetch origin && git switch main && git pull
ls openspec/specs | wc -l
grep -rhoE "^\s*(it|test)\(" apps/api/test apps/web/src/test | wc -l
ls docs/trabajo/revisiones | wc -l
git log --oneline | grep -oE 'us-[0-9]+' | sort -u | wc -l
```

## Preparación de preguntas (4 min)

Una persona responde lo técnico y otra lo de producto y proceso. Respuestas de unos 20 s, terminando con la ruta del fichero.

| Pregunta probable | Respuesta corta | Prueba |
|---|---|---|
| ¿Por qué seis agentes y no uno? | Una responsabilidad y un contrato por fichero cada uno. Así el revisor es independiente y cada vuelta queda trazada. Un solo agente se aprobaría a sí mismo. | `sistema-agentes.md` → «Por qué este diseño» |
| ¿Cómo evitáis tests y código mal de la misma forma? | Los tests salen de la spec aprobada y code-reviewer los revisa criterio a criterio antes de que exista código. El caso de US-21 CA3. | `revisiones/US-21-tests-v1.md` |
| ¿Por qué Haiku para revisar? | Es una comprobación acotada sobre spec y tests ya aprobados. Ahorra ~0,15–0,30 $ por historia. | `coste.md` |
| ¿Qué pasa si un bucle no converge? | Máximo 2 vueltas; después el ciclo se para y pide a una persona. | `ciclo.md` |
| ¿Cuánto cuesta y cómo lo medís? | `budget.js` antes y después de cada historia. ~1,40 $ por historia. Hay huecos (contador reiniciado, sesiones de escritorio) y están documentados. | `coste-por-epica.md` |
| ¿Cómo entró el CR? | Mismo `/ciclo`, `modify-spec` con delta y tests obsoletos retirados de forma explícita. | `cambios-requisitos.md` |
| ¿Qué falló? | E1 se cerró sin pantalla porque ningún agente leía el wireframe. `npm test` en verde con la build rota. La PR abierta sin confirmación. | `lecciones.md` |
| ¿Qué cambiaríais? | Ejecutar el build dentro de los agentes, poner la confirmación en los permisos y leer la épica entera desde el primer agente. | `lecciones.md` |
| ¿Dónde está la memoria y quién la escribe? | `.claude/memory/`, versionada y de solo añadir. Solo la escribe el orquestador al cerrar cada historia. | `sistema-agentes.md` → «Memoria compartida» |
| ¿Qué hicisteis vosotros y qué los agentes? | Nosotros diseñamos agentes, skills y puertas, y aprobamos historias, specs y merges. El código de las historias lo escribieron los agentes. | `git log`, `revisiones/` |
| ¿Qué falta? | [Completar a las 17:30: E3, E4 y CR2 pendientes] | `coste-por-epica.md` |

## Lista para antes de salir

- [ ] Cifras recalculadas después de las 17:30 y copiadas en las diapositivas 1 y 4.
- [ ] Vídeo de respaldo del ciclo de US-21 (o capturas), con el rótulo de velocidad si está acelerado.
- [ ] `npm run seed && npm run dev` arrancado antes de subir; pestañas abiertas en la app, `US-21-tests-v1.md` y el terminal con `git grep`.
- [ ] Zoom del navegador y de la terminal al 150 %; notificaciones silenciadas.
- [ ] Nombres y quién diseñó qué agente en la diapositiva 5.
- [ ] Ensayo cronometrado en voz alta al menos dos veces; si pasa de 5:00, recortar el bloque de CR, no la demo.
