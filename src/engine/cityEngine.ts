import { MAP_SIZE, tileKey, type CityState, type Milestone, type Tile, type ZoneType } from '../game/types';

const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

function hasRoadAccess(tiles: Record<string, Tile>, x: number, z: number): boolean {
  return DIRECTIONS.some(([dx, dz]) => Boolean(tiles[tileKey(x + dx, z + dz)]?.road));
}

function updateMilestones(city: CityState): { milestones: Milestone[]; rewards: number } {
  let rewards = 0;
  const milestones = city.milestones.map((item) => {
    const progress = city[item.metric === 'population' ? 'population' : item.metric === 'roads' ? 'roadCount' : item.metric === 'buildings' ? 'buildingCount' : 'serviceCount'];
    const completed = item.completed || progress >= item.target;
    if (!item.completed && completed) rewards += item.reward;
    return { ...item, progress, completed };
  });
  return { milestones, rewards };
}

function createBuilding(kind: ZoneType, x: number, z: number, day: number) {
  const level = 1;
  return {
    id: `${kind}-${x}-${z}-${day}`,
    kind,
    level,
    residents: kind === 'residential' ? 18 : 0,
    jobs: kind === 'residential' ? 0 : kind === 'commercial' ? 11 : 16,
  };
}

export function simulateDay(input: CityState): CityState {
  const tiles: Record<string, Tile> = structuredClone(input.tiles);
  let population = 0;
  let jobs = 0;
  let buildingCount = 0;
  let roadCount = 0;
  let serviceCount = 0;

  for (let z = 0; z < MAP_SIZE; z += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const key = tileKey(x, z);
      const tile = tiles[key];
      if (!tile) continue;
      if (tile.road) roadCount += 1;
      if (tile.service) serviceCount += 1;
      if (tile.building) {
        if ((input.day + 1) % 5 === 0 && tile.building.level < 5) {
          tile.building.level += 1;
          if (tile.building.kind === 'residential') tile.building.residents += 9;
          else if (tile.building.kind === 'commercial') tile.building.jobs += 6;
          else if (tile.building.kind === 'industrial') tile.building.jobs += 8;
        }
        buildingCount += 1;
        population += tile.building.residents;
        jobs += tile.building.jobs;
      }
      if (tile.zone && !tile.building && hasRoadAccess(tiles, x, z)) {
        const demand = tile.zone === 'residential' ? Math.max(0, jobs + 30 - population) : Math.max(0, population + 30 - jobs);
        if (demand > 0) {
          tile.building = createBuilding(tile.zone, x, z, input.day + 1);
          buildingCount += 1;
          population += tile.building.residents;
          jobs += tile.building.jobs;
        }
      }
    }
  }

  const serviceCapacity = serviceCount * 75;
  const serviceCoverage = Math.min(1, serviceCapacity / Math.max(1, population));
  const balance = Math.min(1, jobs / Math.max(1, population));
  const happiness = Math.max(35, Math.min(98, Math.round(54 + balance * 25 + serviceCoverage * 17 - Math.max(0, population - roadCount * 45) * 0.015)));
  const dailyIncome = Math.round(population * 2.3 + jobs * 1.5 + 80);
  const dailyExpenses = Math.round(roadCount * 5 + buildingCount * 9 + serviceCount * 55);
  const milestoneResult = updateMilestones({ ...input, tiles, population, jobs, roadCount, buildingCount, serviceCount });

  return {
    ...input,
    tiles,
    population,
    jobs,
    happiness,
    day: input.day + 1,
    roadCount,
    buildingCount,
    serviceCount,
    money: input.money + dailyIncome - dailyExpenses + milestoneResult.rewards,
    milestones: milestoneResult.milestones,
    updatedAt: Date.now(),
  };
}

export function applyTileAction(city: CityState, x: number, z: number, tool: string, serviceType: 'park' | 'school' | 'clinic' = 'park'): { city: CityState; message: string; ok: boolean } {
  if (x < 0 || z < 0 || x >= MAP_SIZE || z >= MAP_SIZE) return { city, message: 'Outside the buildable area', ok: false };
  const key = tileKey(x, z);
  const current = city.tiles[key] ?? {};
  const next = structuredClone(city);
  const tile: Tile = { ...current };
  const costs: Record<string, number> = { road: 60, residential: 0, commercial: 0, industrial: 0, services: serviceType === 'park' ? 1_800 : serviceType === 'school' ? 4_500 : 6_000, bulldoze: 0, select: 0 };
  const cost = costs[tool] ?? 0;

  if (tool !== 'bulldoze' && tool !== 'select' && next.money < cost) return { city, message: 'Not enough funds for this construction', ok: false };
  if (tool === 'bulldoze' && current.building && next.money < 100) return { city, message: 'You need $100 to clear this building', ok: false };
  if (tool === 'select') return { city, message: '', ok: true };

  if (tool === 'road') {
    if (tile.road) return { city, message: 'There is already a road here', ok: false };
    tile.road = true;
    delete tile.zone;
    delete tile.building;
    delete tile.service;
    next.money -= cost;
  } else if (tool === 'residential' || tool === 'commercial' || tool === 'industrial') {
    if (tile.road || tile.service) return { city, message: 'Choose an empty plot, not a road or service site', ok: false };
    if (tile.zone === tool) return { city, message: 'This plot already has that zoning', ok: false };
    tile.zone = tool as ZoneType;
    tile.building = undefined;
  } else if (tool === 'services') {
    if (tile.road || tile.zone || tile.service) return { city, message: 'Choose an empty plot for a public service', ok: false };
    tile.service = serviceType;
    tile.building = undefined;
    next.money -= cost;
  } else if (tool === 'bulldoze') {
    if (!tile.road && !tile.zone && !tile.building && !tile.service) return { city, message: 'Nothing to remove here', ok: false };
    if (tile.building) next.money -= 100;
    delete tile.road;
    delete tile.zone;
    delete tile.building;
    delete tile.service;
  }

  if (Object.keys(tile).length === 0) delete next.tiles[key];
  else next.tiles[key] = tile;
  next.updatedAt = Date.now();
  next.roadCount = Object.values(next.tiles).filter((value) => value.road).length;
  next.buildingCount = Object.values(next.tiles).filter((value) => value.building).length;
  next.serviceCount = Object.values(next.tiles).filter((value) => value.service).length;
  next.population = Object.values(next.tiles).reduce((sum, value) => sum + (value.building?.residents ?? 0), 0);
  next.jobs = Object.values(next.tiles).reduce((sum, value) => sum + (value.building?.jobs ?? 0), 0);
  const updatedMilestones = updateMilestones(next);
  next.milestones = updatedMilestones.milestones;
  next.money += updatedMilestones.rewards;
  const label = tool === 'road' ? 'Road placed' : tool === 'services' ? `${serviceType} built` : tool === 'bulldoze' ? 'Plot cleared' : `${tool} zoning added`;
  return { city: next, message: label, ok: true };
}
