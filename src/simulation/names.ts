import { nextInt } from './rng';
import type { WorldState } from './types';

type Gender = 'female' | 'male';

const FEMALE_NAMES = [
  'Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen',
  'Nancy', 'Lisa', 'Margaret', 'Betty', 'Sandra', 'Ashley', 'Dorothy', 'Kimberly', 'Emily', 'Donna',
  'Michelle', 'Carol', 'Amanda', 'Melissa', 'Deborah', 'Stephanie', 'Rebecca', 'Laura', 'Heather', 'Anna',
  'Nicole', 'Helen', 'Samantha', 'Katherine', 'Christine', 'Debra', 'Rachel', 'Catherine', 'Joan', 'Evelyn',
] as const;

const MALE_NAMES = [
  'James', 'Robert', 'John', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Charles',
  'Christopher', 'Daniel', 'Matthew', 'Anthony', 'Mark', 'Donald', 'Steven', 'Paul', 'Andrew', 'Joshua',
  'Kevin', 'Brian', 'George', 'Edward', 'Ronald', 'Timothy', 'Jason', 'Jeffrey', 'Ryan', 'Jacob',
  'Gary', 'Nicholas', 'Eric', 'Jonathan', 'Stephen', 'Larry', 'Justin', 'Scott', 'Brandon', 'Benjamin',
] as const;

const POOLS: Record<Gender, readonly string[]> = { female: FEMALE_NAMES, male: MALE_NAMES };

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

export function isNameForGender(name: string, gender: Gender): boolean {
  return POOLS[gender].includes(firstName(name));
}

export function createUniqueName(state: WorldState, gender: Gender, usedNames?: Set<string>): string {
  const used = usedNames ?? new Set(state.inhabitants.map((inhabitant) => firstName(inhabitant.name)));
  const pool = POOLS[gender];
  for (let attempt = 0; attempt < 200; attempt++) {
    const name = pool[nextInt(state, 0, pool.length - 1)];
    if (!used.has(name)) return name;
  }
  const first = pool[nextInt(state, 0, pool.length - 1)];
  let suffix = 2;
  let name = first;
  while (used.has(name)) {
    name = `${first} ${suffix}`;
    suffix++;
  }
  return name;
}

export function ensureUniqueNames(state: WorldState): void {
  const used = new Set<string>();
  for (const inhabitant of state.inhabitants) {
    const first = firstName(inhabitant.name);
    if (first && isNameForGender(first, inhabitant.gender) && !used.has(first)) {
      inhabitant.name = first;
    } else {
      inhabitant.name = createUniqueName(state, inhabitant.gender, used);
    }
    used.add(inhabitant.name);
  }
}
