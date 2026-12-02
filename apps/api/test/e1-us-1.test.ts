import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { calcularDisponibilidad } from '../src/domain/estaciones.js';
import type { EstadoVehiculo, TipoVehiculo } from '../src/domain/estaciones.js';

const v = (estado: EstadoVehiculo, tipo: TipoVehiculo = 'BICI') => ({ tipo, estado });

describe('[US-1] Listar estaciones con disponibilidad', () => {
  let lista: any[];

  beforeAll(async () => {
    const db = openDb(':memory:');
    seed(db);
    const app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
    // WHEN (compartido por los criterios sobre datos semilla)
    const res = await request(app).get('/api/estaciones');
    expect(res.status).toBe(200);
    lista = res.body;
  });

  it('[US-1] CA1 solo estaciones activas', () => {
    // GIVEN datos semilla; WHEN GET /estaciones (en beforeAll)
    // THEN
    expect(lista).toHaveLength(8);
    expect(lista.map((e) => e.id)).not.toContain('ST-09');
  });

  it('[US-1] CA2 cifras de una estación', () => {
    // GIVEN datos semilla; WHEN GET /estaciones
    const st = lista.find((e) => e.id === 'ST-01');
    // THEN
    expect(st.bicisDisponibles).toBe(10);
    expect(st.patinetesDisponibles).toBe(4);
    expect(st.docksLibres).toBe(2);
    expect(st.semaforo).toBe('NORMAL');
  });

  it('[US-1] CA3 un vehículo averiado no cuenta como disponible pero sí ocupa dock', () => {
    // GIVEN datos semilla (B-060 AVERIADO en ST-08); WHEN GET /estaciones
    const st = lista.find((e) => e.id === 'ST-08');
    // THEN
    expect(st.bicisDisponibles).toBe(4);
    expect(st.patinetesDisponibles).toBe(2);
    expect(st.docksLibres).toBe(9);
  });

  it('[US-1] CA4 un vehículo EN_USO no ocupa dock', () => {
    // GIVEN
    const vehiculos = [v('DISPONIBLE'), v('DISPONIBLE'), v('DISPONIBLE'), v('EN_USO')];
    // WHEN
    const r = calcularDisponibilidad(10, vehiculos);
    // THEN
    expect(r.docksLibres).toBe(7);
  });

  it('[US-1] CA5 semáforo VACIA', () => {
    // GIVEN
    const vehiculos = [v('AVERIADO'), v('AVERIADO'), v('RESERVADO')];
    // WHEN
    const r = calcularDisponibilidad(10, vehiculos);
    // THEN
    expect(r.semaforo).toBe('VACIA');
  });

  it('[US-1] CA6 semáforo LLENA', () => {
    // GIVEN
    const vehiculos = [v('DISPONIBLE'), v('DISPONIBLE', 'PATINETE'), v('RESERVADO'), v('AVERIADO')];
    // WHEN
    const r = calcularDisponibilidad(4, vehiculos);
    // THEN
    expect(r.docksLibres).toBe(0);
    expect(r.semaforo).toBe('LLENA');
  });

  it('[US-1] CA7 LLENA prevalece sobre VACIA', () => {
    // GIVEN
    const vehiculos = [v('AVERIADO'), v('AVERIADO')];
    // WHEN
    const r = calcularDisponibilidad(2, vehiculos);
    // THEN
    expect(r.semaforo).toBe('LLENA');
  });

  it('[US-1] CA8 orden por nombre', () => {
    // GIVEN datos semilla; WHEN GET /estaciones
    const n = lista.map((e) => e.nombre);
    // THEN
    expect(n.indexOf('Biblioteca General')).toBeLessThan(n.indexOf('CPI'));
    expect(n.indexOf('CPI')).toBeLessThan(n.indexOf('ETSA'));
    expect(n.indexOf('ETSA')).toBeLessThan(n.indexOf('ETSID'));
    expect(n.indexOf('ETSID')).toBeLessThan(n.indexOf('ETSINF'));
  });
});
