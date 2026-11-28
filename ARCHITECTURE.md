# SKYLINE City Builder — Architecture

## Product direction

SKYLINE is a desktop-first, mobile-capable browser city builder. It uses a readable isometric 3D view, bright arcade accents, detailed procedural buildings and a simulation that becomes deeper in layers. The goal is a distinctive browser city-builder, not a feature-for-feature clone of a PC game.

## Runtime layers

### 1. Presentation — React + TypeScript

`src/App.tsx` owns the title screen, mode selection, construction palette, HUD, inspector, milestones, save/import/export actions and player input state. It never performs city simulation calculations directly.

`src/styles/global.css` owns the SKYLINE design system and responsive layout. The city remains the visual focal point; controls sit in compact overlays and collapse on smaller screens.

### 2. World renderer — Three.js

`src/components/CityScene.tsx` owns:

- WebGL scene, lighting, shadows, terrain, map grid and procedural scenery.
- Orthographic/isometric camera with orbit, pan and zoom.
- Raycasting from pointer position to a world tile.
- Rendering of road tiles, zones, buildings and service structures.

The renderer receives `CityState` as input. It does not decide construction cost, demand, population or city income. This boundary lets the simulation evolve without tying gameplay rules to meshes.

### 3. Domain model — `src/game/types.ts`

`CityState` is the canonical, serialisable city document. It has a schema version from the beginning so future save migrations can be explicit. The initial model includes the map tile collection, city mode, treasury, population, jobs, happiness, calendar, counts and milestone progress.

Coordinates are integer tile coordinates. A stable `x,z` key is used for lookup. World-space conversion belongs to the renderer only.

### 4. Simulation and commands — `src/engine/`

`cityEngine.ts` contains pure gameplay operations:

- `applyTileAction` validates placement, enforces tile compatibility and deducts costs.
- `simulateDay` advances buildings, population, jobs, happiness, milestones, income and upkeep.

`simulation.worker.ts` runs the daily simulation outside the UI thread. The UI sends a serialisable city snapshot and accepts the response only if the underlying city version has not changed in the meantime. That prevents a delayed simulation result from overwriting a player's more recent construction command.

The first simulation uses a simple local road-access rule. A proper road graph and pathfinding are intentionally separate future systems.

### 5. Persistence — `src/game/saveStore.ts`

- IndexedDB stores the full city state.
- Local Storage retains a small save pointer and acts as a fallback if IndexedDB is unavailable.
- JSON export creates a portable backup.
- JSON import validates the schema, city metadata, map bounds, tile contents, building values, milestones and a 2 MB file limit before loading. Recovered browser saves pass through the same validator.

The current version is single-device and does not require an account or server.

## Target systems and ownership

| System | Future owner | Planned responsibility |
|---|---|---|
| Road network | `engine/roads/` | Segments, junctions, lane directions, connectivity and pathfinding |
| Traffic | `engine/traffic/` | Agent spawning, routes, congestion, parking and traffic rules |
| Zoning | `engine/zoning/` | Density, frontage, land value, demand and building suitability |
| Economy | `engine/economy/` | Taxes, budgets, upkeep, trade, employment and city services |
| Utilities | `engine/utilities/` | Electricity, water, sewage and waste network simulations |
| Services | `engine/services/` | Education, health, fire, police, parks and service coverage |
| Districts | `engine/districts/` | District policies, names, boundaries and specialist areas |
| Scenarios | `game/scenarios/` | Career objectives, unlocks, timed challenges and scenarios |
| Saves | `game/saveStore.ts` + API | Save migrations, cloud sync and multiple save slots |
| Accounts | Backend | Authentication, player profiles, achievements and cross-device saves |

## Target hosting and backend

### Initial release

- GitHub Pages serves the static Vite build.
- IndexedDB stores cities locally.
- No server, account system, API keys or paid service is required for the initial single-player build.

### Later online layer

When cloud saves and profiles are needed, add a small API and PostgreSQL database. The database should store player identity references, save metadata, versioned city snapshots and achievement records. Large world state should not be sent to a public leaderboard endpoint. Server-side validation, ownership checks, request limits and migrations are required before enabling shared saves.

## Simulation performance rules

1. Simulation runs at a fixed game-day cadence, separate from the render frame rate.
2. Renderer objects are derived from game state; Three.js objects are never used as the source of truth.
3. Expensive traffic and utility calculations will be spatially partitioned and processed in workers.
4. Large repeated meshes should be instanced or batched before the world size increases substantially.
5. Save data must remain serialisable and versioned.
6. Every new simulation system needs deterministic unit tests before it is surfaced as a working HUD metric.

## Development roadmap

### Milestone 0 — Playable foundation (current 0.1.0)

- Isometric 3D scene, rotation, pan, mouse-wheel zoom and touch rotation/pinch zoom.
- 30 × 30 build area.
- Grid roads, mouse-drag brush construction, three zoning types, public service plots and bulldozing.
- Procedural growable buildings and basic visual services.
- Daily worker simulation, treasury, population, jobs, happiness and basic upkeep.
- Sandbox and career starts, milestones, local save/load and save-file import/export.

### Milestone 1 — Construction quality

- Road direction, road snapping, curves and elevation-aware placement.
- Road snapping, curves and elevation-aware placement.
- Better building footprints, lot frontage and zoning setbacks.
- Terrain painting, water boundaries, trees and map generation.
- Undo/redo, placement previews and better selection tools.

### Milestone 2 — Living city

- Road graph and citizen/vehicle route planning.
- Traffic agents, pedestrians, congestion and parking.
- Demand simulation for residential, commercial and industrial growth.
- Districts, taxes, budgets, land value and pollution.
- Electricity, water, sewage and waste systems.
- Service coverage and citizen needs.

### Milestone 3 — Progression and polish

- Career scenarios, objectives, unlocks and tutorials.
- More building families and architectural variation.
- Audio, effects, weather/time-of-day and visual optimisation.
- Larger maps, performance profiling and accessibility controls.

### Milestone 4 — Online features

- Player accounts and profiles.
- Cloud save slots and safe conflict resolution.
- Achievements and optional leaderboards.
- Shared city viewing only after save validation and privacy rules are established.

## Current limitations

Version 0.1.0 is a functional construction-and-growth foundation, not a finished large-scale simulation. Roads are square grid tiles, road access is adjacent-tile based, citizen routes and traffic do not exist yet, service structures are simplified, and there is no cloud account system. The UI only displays values calculated by the current engine; later systems must be implemented before their deeper metrics are shown.
