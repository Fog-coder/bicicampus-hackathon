#!/usr/bin/env node
/*
 * Control de presupuesto del hackathon (sin dependencias, solo Node).
 *
 * Cada alumno tiene ~50 $ de crédito de API. Claude Code solo conoce el coste de la sesión actual,
 * así que este script mantiene un "libro" local por máquina sumando todas las sesiones.
 *
 * Modos:
 *   statusline   lee el JSON de la statusline por stdin, actualiza el libro e imprime una línea
 *   session      SessionStart hook: recuerda al modelo el presupuesto consumido
 *   pre-agent    PreToolUse (Task/Agent): por encima del 90 % pide confirmación humana antes de lanzar subagentes
 *   report       imprime un resumen en Markdown (para docs/evidencias)
 *   reset        (solo uso manual) vacía el libro
 *
 * Presupuesto: variable HACKATHON_BUDGET_USD (por defecto 50).
 * Libro: .claude/scratchpad/coste.json (git-ignored).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = process.env.CLAUDE_PROJECT_DIR || path.join(__dirname, '..', '..');
const LEDGER = path.join(ROOT, '.claude', 'scratchpad', 'coste.json');
const BUDGET = Number(process.env.HACKATHON_BUDGET_USD || 50);

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch { return ''; }
}
function load() {
  try { return JSON.parse(fs.readFileSync(LEDGER, 'utf8')); } catch { return { sessions: {} }; }
}
function save(l) {
  try {
    fs.mkdirSync(path.dirname(LEDGER), { recursive: true });
    fs.writeFileSync(LEDGER, JSON.stringify(l, null, 2));
  } catch { /* nunca romper la sesión por el libro */ }
}
function total(l) {
  return Object.values(l.sessions || {}).reduce((s, x) => s + (Number(x.cost) || 0), 0);
}
const usd = (n) => `${n.toFixed(2)} $`;
const pct = (n) => Math.round((n / BUDGET) * 100);

function bar(p) {
  const w = 10, f = Math.min(w, Math.round((p / 100) * w));
  return '█'.repeat(f) + '░'.repeat(w - f);
}

const mode = process.argv[2] || 'statusline';
const l = load();

if (mode === 'statusline') {
  let input = {};
  try { input = JSON.parse(readStdin() || '{}'); } catch { /* ignore */ }
  const sid = input.session_id || 'desconocida';
  const cost = Number(input.cost && input.cost.total_cost_usd) || 0;
  const model = (input.model && (input.model.display_name || input.model.id)) || '?';
  const prev = l.sessions[sid];
  if (!prev || cost >= (Number(prev.cost) || 0)) {
    l.sessions[sid] = { cost, model, updated: new Date().toISOString() };
    save(l);
  }
  const t = total(l);
  const p = pct(t);
  const flag = p >= 90 ? '🔴' : p >= 70 ? '🟠' : '🟢';
  process.stdout.write(`${flag} ${model} · sesión ${usd(cost)} · total ${usd(t)}/${BUDGET} $ ${bar(p)} ${p}%`);
  process.exit(0);
}

if (mode === 'session') {
  const t = total(l);
  const p = pct(t);
  let msg = `[Presupuesto hackathon] Consumido en esta máquina: ${usd(t)} de ${BUDGET} $ (${p}%). ` +
    'Política: Sonnet por defecto, Haiku para tareas mecánicas, Opus solo justificado. Pasa rutas de fichero a los subagentes, no contenido.';
  if (p >= 70) msg += ' ATENCIÓN: queda poco presupuesto; prioriza cerrar historias abiertas y evita lanzar subagentes nuevos.';
  process.stdout.write(msg);
  process.exit(0);
}

if (mode === 'pre-agent') {
  readStdin();
  const t = total(l);
  const p = pct(t);
  if (p >= 90) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `Presupuesto al ${p}% (${usd(t)} de ${BUDGET} $). ¿Seguro que quieres lanzar otro subagente?`,
      },
    }));
  }
  process.exit(0);
}

if (mode === 'report') {
  const rows = Object.entries(l.sessions || {})
    .sort((a, b) => String(a[1].updated).localeCompare(String(b[1].updated)))
    .map(([id, s]) => `| ${String(s.updated).slice(0, 16).replace('T', ' ')} | ${s.model} | ${id.slice(0, 8)} | ${usd(Number(s.cost) || 0)} |`);
  const t = total(l);
  process.stdout.write([
    `## Coste de Claude Code en esta máquina`,
    ``,
    `Total: **${usd(t)}** de ${BUDGET} $ (${pct(t)}%) · ${rows.length} sesiones`,
    ``,
    `| Última actualización | Modelo | Sesión | Coste |`,
    `|---|---|---|---|`,
    ...rows,
    ``,
  ].join('\n'));
  process.exit(0);
}

if (mode === 'reset') {
  save({ sessions: {} });
  process.stdout.write('Libro de costes vaciado.\n');
  process.exit(0);
}

process.stderr.write(`Modo desconocido: ${mode}\n`);
process.exit(0);
