import { createWorld, stepWorld } from '../src/simulation/engine';
import { discoverTechnology, TECHNOLOGY_ORDER } from '../src/simulation/technology';

const world = createWorld(12345);
const actions = new Set<string>();
const days = 60;

for (let i = 0; i < days * 144; i++) {
  stepWorld(world);
  if (i % 144 === 0) {
    for (const id of TECHNOLOGY_ORDER) discoverTechnology(world, id);
  }
  if (i % 10 === 0) {
    for (const inhabitant of world.inhabitants) actions.add(inhabitant.action);
  }
}

const alive = world.inhabitants.filter((i) => i.alive);
const avg = (key: 'food' | 'water' | 'rest'): number =>
  alive.length === 0 ? 0 : alive.reduce((s, i) => s + i.needs[key], 0) / alive.length;
const resources = world.settlements.reduce(
  (sum, settlement) => ({
    food: sum.food + settlement.stockpile.food,
    wood: sum.wood + settlement.stockpile.wood,
    stone: sum.stone + settlement.stockpile.stone,
    minerals: sum.minerals + settlement.stockpile.minerals,
    energy: sum.energy + settlement.stockpile.energy,
    goods: sum.goods + settlement.stockpile.goods,
    currency: sum.currency + settlement.stockpile.currency,
  }),
  { food: 0, wood: 0, stone: 0, minerals: 0, energy: 0, goods: 0, currency: 0 },
);

console.log(
  JSON.stringify(
    {
      seed: world.seed,
      daysSimulated: days,
      population: alive.length,
      deaths: world.stats.deaths,
      births: world.stats.births,
      buildings: world.buildings.filter((building) => building.complete).length,
      foodEaten: world.stats.foodEaten,
      waterDrunk: world.stats.waterDrunk,
      foodProduced: world.stats.foodProduced,
      avgNeeds: { food: avg('food').toFixed(1), water: avg('water').toFixed(1), rest: avg('rest').toFixed(1) },
      resources: Object.fromEntries(Object.entries(resources).map(([key, value]) => [key, Math.floor(value)])),
      technologies: world.technology.discovered,
      research: world.technology.research.toFixed(1),
      events: world.events.length,
      latestEvent: world.events[world.events.length - 1]?.title ?? null,
      historyPoints: world.history.length,
      actionsObserved: [...actions].sort(),
    },
    null,
    2,
  ),
);

if (world.stats.foodEaten === 0 || world.stats.waterDrunk === 0) {
  console.error('SMOKE FAIL: inhabitants never ate or drank');
  process.exit(1);
}
if (world.stats.foodProduced === 0) {
  console.error('SMOKE FAIL: no food production occurred');
  process.exit(1);
}
if (world.technology.discovered.length === 0) {
  console.error('SMOKE FAIL: no technology was discovered');
  process.exit(1);
}
if (actions.size < 5 || world.history.length < 2) {
  console.error('SMOKE FAIL: behaviors or history did not develop');
  process.exit(1);
}
console.log('SMOKE PASS');
