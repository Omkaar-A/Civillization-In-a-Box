import { createWorld, stepWorld } from '../src/simulation/engine';

const world = createWorld(12345);
const actions = new Set<string>();
const days = 20;

for (let i = 0; i < days * 144; i++) {
  stepWorld(world);
  if (i % 10 === 0) {
    for (const inh of world.inhabitants) actions.add(inh.action);
  }
}

const alive = world.inhabitants.filter((i) => i.alive);
const avg = (key: 'food' | 'water' | 'rest'): number =>
  alive.length === 0 ? 0 : alive.reduce((s, i) => s + i.needs[key], 0) / alive.length;

console.log(
  JSON.stringify(
    {
      seed: world.seed,
      daysSimulated: days,
      population: alive.length,
      deaths: world.stats.deaths,
      foodEaten: world.stats.foodEaten,
      waterDrunk: world.stats.waterDrunk,
      avgNeeds: { food: avg('food').toFixed(1), water: avg('water').toFixed(1), rest: avg('rest').toFixed(1) },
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
if (actions.size < 5) {
  console.error('SMOKE FAIL: too few distinct behaviors observed');
  process.exit(1);
}
console.log('SMOKE PASS');
