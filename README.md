# SKYLINE City Builder

A browser-based, stylized-realistic 3D city-building game. This is a separate project from the existing SKYLINE live flight-radar website; that repository is intentionally left untouched.

## Current playable foundation — 0.1.0

- Rotatable orthographic 3D/isometric city camera with zoom and pan.
- 30 × 30 build area with road tiles, residential/commercial/industrial zoning, service plots and bulldozing.
- Mouse-drag brush construction, touch placement, camera rotation, pan and pinch zoom.
- Procedural buildings, parks, schools and clinics rendered in Three.js.
- A separate Web Worker runs the day-by-day city simulation.
- Basic population, jobs, happiness, municipal income/upkeep and career milestones.
- Sandbox and career starts with different starting treasuries.
- IndexedDB city saves, local-storage fallback, JSON import/export.
- Responsive game HUD and construction panels.

## Run locally

Requires Node.js 20.19+ or 22.12+ (Vite 7 support baseline).

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Publish as a separate website

The existing `echoairgroup/SKYLINE` repository is the flight-radar project and must remain untouched. Create a **new, separate public repository** named `SKYLINE-CITY`, upload the contents of this folder to its `main` branch, then open **Settings → Pages** and select **GitHub Actions** as the deployment source. The included workflow builds and publishes the game on every push to `main`.

After the first successful deployment, the expected address is `https://echoairgroup.github.io/SKYLINE-CITY/`.

## Quality checks

```bash
npm run typecheck
npm run test:engine
npm run build
```

The automated tests cover construction costs, road-connected zoning growth, service placement, daily simulation, progression rewards, bulldozing and malformed/oversized save-file rejection.

## Architecture

```text
src/
  components/CityScene.tsx       Three.js renderer, camera and tile picking
  engine/cityEngine.ts           Deterministic city rules and construction costs
  engine/simulation.worker.ts    Background simulation worker
  game/types.ts                  Versioned city-state model
  game/saveStore.ts              IndexedDB save/load and JSON import/export
  App.tsx                        React HUD, menus and game orchestration
  styles/global.css              Responsive SKYLINE visual system
```

The renderer is deliberately separate from simulation state. The next systems can add road-network graph connectivity, traffic agents, service coverage, utilities, demand, taxes, districts and richer career scenarios without making the rendering layer own game rules.

## Initial scope and limitations

This version is a genuine playable foundation, not a finished Cities: Skylines-scale simulation. Roads are currently placed as grid tiles; traffic, pathfinding, water/power networks, zoning demand curves, terrain editing and cloud accounts are not implemented yet. Those will be developed as distinct systems and tested before being presented as active gameplay.
