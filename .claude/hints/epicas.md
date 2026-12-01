# Dónde están las épicas

Los requisitos **no están en GitHub Issues**: la organización los publica en la **wiki del evento** y vuestros agentes los descargan de internet. Así no hace falta ningún tablero ni gestionar usuarios.

> URL de la wiki: **https://salvador-manzanera-ntt.github.io/NTTDATAxUPV-Agentic-Hackathon/**
> Si cambia, se avisa en la sala. El dominio ya está permitido para `WebFetch` en `.claude/settings.json`.

## Qué se publica y cuándo

| Épicas | Cuándo | Dónde |
|---|---|---|
| `E0`–`E5` | Día 1, antes de las 16:00 | `https://salvador-manzanera-ntt.github.io/NTTDATAxUPV-Agentic-Hackathon/epicas/E0.md` … `E5.md` |
| `CR1` | Día 2, 17:45 | `https://salvador-manzanera-ntt.github.io/NTTDATAxUPV-Agentic-Hackathon/epicas/CR1.md` |
| `CR2` | Día 2, 18:15 | `https://salvador-manzanera-ntt.github.io/NTTDATAxUPV-Agentic-Hackathon/epicas/CR2.md` |

- **Índice** de lo ya publicado (JSON): `https://salvador-manzanera-ntt.github.io/NTTDATAxUPV-Agentic-Hackathon/epicas/index.json`.
- Versión para leer en el navegador: `https://salvador-manzanera-ntt.github.io/NTTDATAxUPV-Agentic-Hackathon/epica-e2.html`, `epica-cr1.html`…
- Hasta su hora, `CR1.md` y `CR2.md` responden 404. **No intentéis adivinar ni buscar los cambios antes de tiempo.**

## Cómo descargarlas

Usad la herramienta `WebFetch` de Claude Code (o pedídsela a un agente). `curl` y `wget` no valen para internet: `wget` está prohibido y `curl` solo se permite contra `localhost`.

1. **Guardad la épica íntegra** en el repo, por ejemplo `docs/epicas/E2.md`, y trabajad desde ese fichero. Si un agente solo la resume, puede perder una regla, un número o un código de error. Los códigos de error son contrato.
2. **Versionad lo que descargáis**: así queda trazado qué versión de la épica usó cada historia y el jurado puede verlo.
3. Un cambio de requisitos **no sustituye** a la épica anterior: abrid un *change* nuevo en OpenSpec que modifique las specs existentes (ver `metodologia-sdd.md`).

## Cuidado con la caché

`WebFetch` puede devolver una página que pidió hace unos minutos. Cuando se publique un cambio de requisitos:

- Pedid directamente `epicas/CR1.md` o `epicas/CR2.md` (direcciones nuevas, sin caché).
- Para el índice, añadid un parámetro: `https://salvador-manzanera-ntt.github.io/NTTDATAxUPV-Agentic-Hackathon/epicas/index.json?v=2`.
- Si la wiki dice que una épica se corrigió, volved a descargarla y comparad con vuestra copia.

## Reglas

- **No editéis las épicas**. Si creéis que hay un error, avisad a un coach.
- La wiki es pública: no escribáis en ningún sitio claves, créditos ni datos personales.
