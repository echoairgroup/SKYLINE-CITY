export const MAP_SIZE = 30;
export const TILE_SIZE = 1.6;

export type GameMode = 'sandbox' | 'career';
export type ZoneType = 'residential' | 'commercial' | 'industrial';
export type ServiceType = 'park' | 'school' | 'clinic';
export type ToolType = 'select' | 'road' | ZoneType | 'services' | 'bulldoze';

export interface Building {
  id: string;
  kind: ZoneType | ServiceType;
  level: number;
  residents: number;
  jobs: number;
}

export interface Tile {
  road?: boolean;
  zone?: ZoneType;
  building?: Building;
  service?: ServiceType;
}

export interface Milestone {
  id: string;
  title: string;
  detail: string;
  target: number;
  reward: number;
  progress: number;
  completed: boolean;
  metric: 'population' | 'roads' | 'buildings' | 'services';
}

export interface CityState {
  schemaVersion: 1;
  id: string;
  name: string;
  mode: GameMode;
  createdAt: number;
  updatedAt: number;
  tiles: Record<string, Tile>;
  money: number;
  population: number;
  jobs: number;
  happiness: number;
  day: number;
  paused: boolean;
  speed: 1 | 2 | 3;
  roadCount: number;
  buildingCount: number;
  serviceCount: number;
  milestones: Milestone[];
}

export interface TileAction {
  x: number;
  z: number;
  tool: ToolType;
  serviceType?: ServiceType;
}

export const tileKey = (x: number, z: number) => `${x},${z}`;

export function createCity(name: string, mode: GameMode): CityState {
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    name: name.trim() || 'New City',
    mode,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    tiles: {},
    money: mode === 'sandbox' ? 350_000 : 75_000,
    population: 0,
    jobs: 0,
    happiness: 72,
    day: 1,
    paused: false,
    speed: 1,
    roadCount: 0,
    buildingCount: 0,
    serviceCount: 0,
    milestones: [
      { id: 'first-roads', title: 'Lay the foundations', detail: 'Build 12 road tiles', target: 12, reward: 4_000, progress: 0, completed: false, metric: 'roads' },
      { id: 'first-citizens', title: 'A place to call home', detail: 'Welcome 100 residents', target: 100, reward: 8_000, progress: 0, completed: false, metric: 'population' },
      { id: 'growing-town', title: 'A growing town', detail: 'Reach 12 buildings', target: 12, reward: 12_000, progress: 0, completed: false, metric: 'buildings' },
      { id: 'city-services', title: 'A city for everyone', detail: 'Build 3 public services', target: 3, reward: 15_000, progress: 0, completed: false, metric: 'services' },
    ],
  };
}
