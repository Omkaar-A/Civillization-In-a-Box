# Civilization in a Box

An original civilization simulation game. The player oversees a tiny living civilization inside a transparent glass box: a complete world with terrain, water, plants, settlements, and autonomous inhabitants who make their own decisions.

## Current features

### Phase 1 — Playable foundation

- Transparent 3D glass box, seeded terrain, animated water, and day/night lighting
- Autonomous inhabitants with identity, age, personality, needs, health, and A* pathfinding
- Food and water systems, plant regrowth, sleeping, starvation, and death
- Pause/resume and 1× / 2× / 4× simulation speeds

### Phase 2 — Functional civilization

- Settlements with stockpiles, housing, construction sites, and development priorities
- Professions including foragers, farmers, woodcutters, miners, builders, artisans, and energy workers
- Resource production, storage, transportation, trade, currency, and environmental degradation
- Buildings, population growth, children, and aging

### Phase 3 — Advanced society

- Relationships, partnerships, leadership, culture, cohesion, happiness, and celebrations
- Education through schools and scholars, plus research-driven technology unlocks
- Condition-driven historical events for discoveries, inventions, births, celebrations, disagreements, crises, and environmental decline

### Phase 4 — Polish and control

- Instanced vegetation, detailed buildings, leader markers, child scaling, and action animations
- Historical trend graphs and an interactive timeline for population, satisfaction, environment, research, food, and events
- Smooth terrain, physical glass and water, dynamic lighting and fog, varied vegetation, articulated citizen models with action animations, Low/Medium/High/Ultra graphics settings, and visible event toasts and 3D markers for historical events
- Automatic daily autosaves, automatic resume from the latest autosave, named saves, renaming, deletion confirmation, migration for older save files, storage-error feedback, and collapsible saved-worlds and civilization panels with responsive layouts
- **Enter mind:** select an inhabitant and click **Enter mind**, or click their head in 3D. This switches to a first-person, eye-level camera; drag the 3D view to look around. Use WASD or arrow keys for movement, with Stop and Release Control actions in the Mind Overlay. Manual destinations use obstacle-aware pathfinding.
- Marriage requires opposite genders, unrelated partners, and ages 20–29 for new partnerships; established marriages persist until an 80+ couple faces hardship
- Inhabitants age, spread infections, and die from illness after 80; younger people can recover from infections.
- Settlements build and upgrade towers as their population grows, and every inhabitant receives a unique, gender-appropriate first name.
- Type a thought such as `eat`, `work`, `sleep`, `marry`, `marry with <name>`, `wander`, `go north`, or `go to 10,12`; known commands execute immediately, while natural-language prompts can use AI with deterministic fallback
- Use the direction buttons to move the inhabitant’s body directly, **Stop** to halt, or **Release** to return to autonomous behavior
- Nearby NPCs can ask questions while you control someone; answer with suggested buttons or typed text, and the answer affects relationships and history
- Mind control opens a clean full-screen action bar with a persistent conversation chat
- While controlling someone’s mind, switch between a front third-person view 2 units away, first-person view, and behind-the-character view; questions include suggestions and a highlighted response box
- Markets, temples, libraries, apartments, and castles add trade, research, cohesion, and housing
- Finite forest, stone, and mineral deposits, soil fertility, forest regrowth, and workers distributed across available buildings
- Research accumulates through scholarly work; players explicitly unlock technologies when prerequisites and research costs are met
- Single/Rivals mode supports Balanced, Explorer, Trader, and Warrior mindsets with raids and trade
- High-DPI rendering and ACES filmic tone mapping improve HDR/4K output
- Detailed houses, farms, workshops, mines, schools, animated smoke, trees with trunks, and a custom favicon

## Architecture

```
src/
  simulation/    Pure deterministic TypeScript core. No React or rendering dependencies.
    engine.ts          World creation and fixed-tick simulation loop
    population.ts      Needs, movement, work, study, eating, and control behavior
    settlement.ts      Settlements, buildings, jobs, and priorities
    economy.ts         Production, construction, transportation, and trade
    growth.ts          Partnership-based population growth
    society.ts         Relationships, leadership, culture, and celebrations
    technology.ts      Research and technology discovery
    mind.ts            Typed thoughts and direct body control
    history.ts         Recorded statistics for graphs
    events.ts          Historical event records
    save.ts            Versioned saves, migration, rename, load, and delete
  rendering/     React Three Fiber scene. Reads simulation state, never mutates it.
  app/           SimHost: clock, selection, mind control, priorities, and persistence
  ui/            Dashboard, brain panel, technology, events, graphs, and save controls
```

### Determinism

The simulation advances in fixed ticks. All randomness comes from a seeded PRNG whose state is part of the save file, so the same seed plus the same sequence of ticks produces the same world. Rendering is a pure function of simulation state and never feeds back into it. When no AI endpoint is configured, typed thoughts and dialogue replies use deterministic in-game fallbacks; configuring an endpoint enables AI for natural-language thoughts and NPC dialogue responses.

### Time

- 1 tick = 10 simulated minutes; 1 day = 144 ticks; 1 year = 10 simulated days
- Base rate: 1 tick per 200 ms at 1× speed; speeds multiply the tick rate
- History is sampled every 24 ticks and capped to keep saves and rendering efficient

## Development

```bash
npm install
npm run dev      # start the dev server
npm test         # run the simulation test suite
npm run smoke    # run a 60-day headless civilization simulation
npm run build    # typecheck and production build
```

## AI interpretation (Vercel + Groq)

By default, Enter Mind uses deterministic in-game fallbacks. To enable AI for natural-language thoughts and NPC dialogue replies:

1. Get a Groq API key from [GroqCloud API Keys](https://console.groq.com/keys). Don’t paste it in chat or commit it.
2. Deploy the Python backend to Vercel:
   - Import the GitHub repository in Vercel, leave **Root Directory** blank, and set **Framework Preset** to Python.
   - Add environment variables:
     - `GROQ_API_KEY` — required, server-side only
     - `GROQ_MODEL` — optional, defaults to `llama-3.3-70b-versatile`
     - `ALLOWED_ORIGINS` — comma-separated allowed browser origins, including `https://omkaar-a.github.io`
   - Deploy. The function URL is `https://<project>.vercel.app/api/interpret`.
3. In GitHub **Settings → Secrets and variables → Actions → Variables**, add `VITE_AI_ENDPOINT` with that function URL.
4. Run **Actions → Deploy to GitHub Pages → Run workflow** again.

The Python/Groq backend is the authoritative AI service. It uses FastAPI, validates AI output, enforces a 30-request-per-minute per-client limit, allows only configured origins, and times out Groq requests after 5 seconds; the frontend allows 6 seconds before using deterministic fallbacks. Rate limiting is per serverless instance and is not a substitute for authentication or usage quotas.

Run backend tests with `python3 -m pip install -r requirements.txt && python3 test_interpret.py`.

## GitHub Pages

The repository includes a GitHub Actions workflow that builds and deploys the game to GitHub Pages on every push to `main`. In repository settings, set **Pages → Source → GitHub Actions**. Do not switch to a branch deployment.

To enable AI interpretation on the deployed site, add a repository Actions variable named `VITE_AI_ENDPOINT` containing your hosted backend’s `/api/interpret` URL. The workflow passes it to the Vite build. Without that variable, the game uses deterministic thought and dialogue fallbacks.
