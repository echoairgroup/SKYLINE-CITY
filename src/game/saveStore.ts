import type { CityState } from './types';

const DB_NAME = 'skyline-city';
const STORE_NAME = 'cities';
const FALLBACK_KEY = 'skyline-city:last-save';

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (!('indexedDB' in window)) return resolve(null);
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

export async function saveCity(city: CityState): Promise<void> {
  const payload = { ...city, updatedAt: Date.now() };
  const db = await openDatabase();
  if (!db) {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(payload));
    return;
  }
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    localStorage.setItem(`${FALLBACK_KEY}:meta`, JSON.stringify({ id: city.id, name: city.name, updatedAt: payload.updatedAt }));
  } catch {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(payload));
  } finally {
    db.close();
  }
}

export async function loadLastCity(): Promise<CityState | null> {
  const db = await openDatabase();
  if (!db) {
    try { return decodeCity(JSON.parse(localStorage.getItem(FALLBACK_KEY) ?? 'null') as unknown); }
    catch { return null; }
  }
  let meta: string | null = null;
  try { meta = localStorage.getItem(`${FALLBACK_KEY}:meta`); } catch { /* storage can be disabled */ }
  if (!meta) {
    db.close();
    try { return decodeCity(JSON.parse(localStorage.getItem(FALLBACK_KEY) ?? 'null') as unknown); }
    catch { return null; }
  }
  let id: string | undefined;
  try { id = (JSON.parse(meta) as { id?: string }).id; } catch { id = undefined; }
  if (!id) { db.close(); return null; }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(decodeCity(req.result as unknown));
    req.onerror = () => resolve(null);
    tx.oncomplete = () => db.close();
  });
}

export async function exportCity(city: CityState): Promise<void> {
  const blob = new Blob([JSON.stringify(city, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${city.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'skyline-city'}.skyline.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === 'string' && values.includes(value as T);
}

function decodeCity(value: unknown): CityState | null {
  if (!isRecord(value)) return null;
  const mode = value.mode;
  const tilesValue = value.tiles;
  if (
    value.schemaVersion !== 1 ||
    typeof value.id !== 'string' || value.id.length < 1 || value.id.length > 120 ||
    typeof value.name !== 'string' || value.name.trim().length < 1 || value.name.length > 48 ||
    (mode !== 'sandbox' && mode !== 'career') ||
    !Number.isFinite(value.money) ||
    !Number.isInteger(value.day) || Number(value.day) < 1 ||
    !Number.isFinite(value.population) || Number(value.population) < 0 ||
    !Number.isFinite(value.jobs) || Number(value.jobs) < 0 ||
    !Number.isFinite(value.happiness) || Number(value.happiness) < 0 || Number(value.happiness) > 100 ||
    typeof value.paused !== 'boolean' ||
    (value.speed !== 1 && value.speed !== 2 && value.speed !== 3) ||
    !Number.isFinite(value.createdAt) || !Number.isFinite(value.updatedAt) ||
    !isRecord(tilesValue) || Object.keys(tilesValue).length > 900 ||
    !Array.isArray(value.milestones) || value.milestones.length > 100
  ) return null;

  const validZones = ['residential', 'commercial', 'industrial'] as const;
  const validServices = ['park', 'school', 'clinic'] as const;
  const validMetrics = ['population', 'roads', 'buildings', 'services'] as const;
  for (const [key, rawTile] of Object.entries(tilesValue)) {
    const [x, z, extra] = key.split(',').map(Number);
    if (extra !== undefined || !Number.isInteger(x) || !Number.isInteger(z) || x < 0 || z < 0 || x >= 30 || z >= 30 || !isRecord(rawTile)) return null;
    if (rawTile.road !== undefined && typeof rawTile.road !== 'boolean') return null;
    if (rawTile.zone !== undefined && !isOneOf(rawTile.zone, validZones)) return null;
    if (rawTile.service !== undefined && !isOneOf(rawTile.service, validServices)) return null;
    if (rawTile.building !== undefined) {
      if (!isRecord(rawTile.building)) return null;
      const building = rawTile.building;
      if (
        typeof building.id !== 'string' || building.id.length < 1 || building.id.length > 160 ||
        !isOneOf(building.kind, validZones) ||
        !Number.isInteger(building.level) || Number(building.level) < 1 || Number(building.level) > 5 ||
        !Number.isFinite(building.residents) || Number(building.residents) < 0 ||
        !Number.isFinite(building.jobs) || Number(building.jobs) < 0 ||
        building.kind !== rawTile.zone || rawTile.road === true || rawTile.service !== undefined
      ) return null;
    }
    if ((rawTile.road === true && (rawTile.zone !== undefined || rawTile.service !== undefined)) ||
        (rawTile.zone !== undefined && rawTile.service !== undefined)) return null;
  }

  for (const milestone of value.milestones) {
    if (!isRecord(milestone) ||
      typeof milestone.id !== 'string' || typeof milestone.title !== 'string' || typeof milestone.detail !== 'string' ||
      !Number.isFinite(milestone.target) || Number(milestone.target) < 1 ||
      !Number.isFinite(milestone.reward) || Number(milestone.reward) < 0 ||
      !Number.isFinite(milestone.progress) || Number(milestone.progress) < 0 ||
      typeof milestone.completed !== 'boolean' || !isOneOf(milestone.metric, validMetrics)) return null;
  }

  return value as unknown as CityState;
}

export async function importCity(file: File): Promise<CityState> {
  if (file.size > 2_000_000) throw new Error('City save is too large to import (2 MB maximum).');
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text()) as unknown;
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const city = decodeCity(parsed);
  if (!city) throw new Error('This file is not a supported SKYLINE city save.');
  return city;
}
