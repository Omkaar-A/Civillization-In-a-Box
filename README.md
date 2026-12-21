# Civilization in a Box

An original civilization simulation game. The player oversees a tiny living civilization contained inside a
transparent glass box: a complete world with terrain, water, plants, and autonomous inhabitants who make their
own decisions.

## Phase 1 — Playable Foundation (current)

- 3D transparent glass box with visible edges, realistic lighting, day/night cycle
- Seeded procedural terrain with land regions, beaches, forests, rock, and a water plane
- Autonomous inhabitants with identity, age, personality traits, needs (food, water, rest), health, and memories of
  what they are doing right now
- Need-driven behavior: wandering, pathfinding to food and water, eating, drinking, sleeping at night, idle pauses
- Food system: plant tiles hold finite food that regrows during daytime; eating depletes local stores
- Water system: inhabitants path to shoreline tiles to drink
- Starvation and dehydration damage health; death is simulated and recorded
- Simulation clock: pause, resume, 1× / 2× / 4× speeds; consistent tick-based time (1 tick = 10 sim minutes,
  1 day = 144 ticks)
- Civilization dashboard: population, satisfaction, food stores, consumption stats, per-inhabitant needs
- Inhabitant inspection: click an inhabitant in the 3D view or the list to see needs, health, age, and traits
- Save / load / delete named civilizations in localStorage; new worlds with a chosen or random seed

## Architecture

```
src/
  simulation/    Pure TypeScript, deterministic core. No rendering or React dependencies.
    rng.ts           Seeded PRNG (mulberry32); state lives in WorldState.rngState
    terrain.ts       Seeded terrain generation
    pathfinding.ts   A* over walkable tiles + nearest-tile queries
    population.ts    Inhabitant creation and need-driven behavior
    engine.ts        createWorld / stepWorld (one simulation tick)
    time.ts          Day/night cycle and clock formatting
    save.ts          localStorage persistence of full simulation state
    simulation.test.ts  Vitest suite (determinism, needs, economy, pathfinding, saves)
  rendering/     React Three Fiber scene. Reads simulation state, never mutates it.
    Scene.tsx        Canvas, camera, orbit controls
    GlassBox.tsx     Transparent walls, edges, base
    TerrainMesh.tsx  Terrain geometry from tile data
    Water.tsx        Animated water plane
    Inhabitants.tsx  Animated inhabitants with tick interpolation
    DayNightLights.tsx  Sun/moon lighting and sky color
  app/           SimHost: clock accumulator, speed control, selection, save/load wiring
  ui/            TopBar (clock), SidePanel (dashboard + inspection), SaveBar (persistence)
```

### Determinism

The simulation advances in fixed ticks. All randomness comes from a seeded PRNG whose state is part of the
save file, so the same seed plus the same sequence of ticks always produces the same world. Rendering is a
pure function of simulation state and never feeds back into it. Tests verify this by stepping two worlds
with the same seed and comparing their full serialized states.

### Time

- 1 tick = 10 simulated minutes; 1 day = 144 ticks (06:00 → 06:00)
- Base rate: 1 tick per 200 ms at 1× speed; speeds multiply the tick rate
- Day is the first half of each cycle; plants regrow only during daytime

## Development

```bash
npm install
npm run dev      # start the dev server
npm test         # run the simulation test suite
npm run build    # typecheck and production build
```

## Roadmap

- **Phase 2 — Functional civilization:** settlements, professions, resource production, population growth,
  buildings, economic interactions
- **Phase 3 — Advanced society:** culture, technology, education, leadership, relationships, procedural
  historical events
- **Phase 4 — Polish:** richer 3D graphics, animations, statistics graphs, save reliability, performance
