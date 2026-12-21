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

const SURNAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor',
  'Thomas', 'Moore', 'Martin', 'Lee', 'Walker', 'Hall', 'Allen', 'Young', 'King', 'Wright',
  'Scott', 'Green', 'Baker', 'Adams', 'Nelson', 'Hill', 'Campbell', 'Mitchell', 'Roberts', 'Carter',
  'Parker', 'Evans', 'Edwards', 'Collins', 'Stewart', 'Sanchez', 'Morris', 'Rogers', 'Reed', 'Cook',
] as const;

const POOLS: Record<Gender, readonly string[]> = { female: FEMALE_NAMES, male: MALE_NAMES };

export function isNameForGender(name: string, gender: Gender): boolean {
  const first = name.trim().split(/\s+/)[0];
  return POOLS[gender].includes(first);
}

export function createUniqueName(state: WorldState, gender: Gender, usedNames?: Set<string>): string {
  const used = usedNames ?? new Set(state.inhabitants.map((inhabitant) => inhabitant.name));
  const pool = POOLS[gender];
  for (let attempt = 0; attempt < 200; attempt++) {
    const first = pool[nextInt(state, 0, pool.length - 1)];
    const last = SURNAMES[nextInt(state, 0, SURNAMES.length - 1)];
    const name = `${first} ${last}`;
    if (!used.has(name)) return name;
  }
  const first = pool[nextInt(state, 0, pool.length - 1)];
  const last = SURNAMES[nextInt(state, 0, SURNAMES.length - 1)];
  let suffix = 2;
  let name = `${first} ${last}`;
  while (used.has(name)) {
    name = `${first} ${last} ${suffix}`;
    suffix++;
  }
  return name;
}

export function ensureUniqueNames(state: WorldState): void {
  const used = new Set<string>();
  for (const inhabitant of state.inhabitants) {
    if (
      !inhabitant.name ||
      used.has(inhabitant.name) ||
      !isNameForGender(inhabitant.name, inhabitant.gender)
    ) {
      inhabitant.name = createUniqueName(state, inhabitant.gender, used);
    }
    used.add(inhabitant.name);
  }
}
