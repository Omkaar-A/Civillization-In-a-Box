import { nextInt } from './rng';
import type { WorldState } from './types';

type Gender = 'female' | 'male';

const FEMALE_NAMES = [
  'Ada', 'Cora', 'Freya', 'Hana', 'Jana', 'Lena', 'Nora', 'Pia', 'Rhea', 'Tala',
  'Vera', 'Yara', 'Zora', 'Alba', 'Cyra', 'Esme', 'Greta', 'Ingrid', 'Katya', 'Mira',
  'Orla', 'Rosa', 'Thalia', 'Violet', 'Calla', 'Elowen', 'Isolde', 'Kira', 'Maren', 'Opal',
  'Una', 'Anja', 'Celia', 'Dalia', 'Elsa', 'Fiona', 'Gwen', 'Hilda', 'Iona', 'Leila',
] as const;

const MALE_NAMES = [
  'Bram', 'Dain', 'Elias', 'Goran', 'Ivo', 'Milo', 'Osric', 'Soren', 'Umar', 'Xander',
  'Zane', 'Boris', 'Dmitri', 'Florian', 'Jonas', 'Liam', 'Nikolai', 'Pavel', 'Stellan', 'Ulric',
  'Ansel', 'Dorian', 'Fenn', 'Galen', 'Jorah', 'Leif', 'Nico', 'Tovin', 'Alfred', 'Arthur',
  'Benjamin', 'Callum', 'David', 'Edward', 'Felix', 'Henry', 'Isaac', 'Julian', 'Lucas', 'Mateo',
] as const;

const SURNAMES = [
  'Stone', 'River', 'Ember', 'Willow', 'Ash', 'Brook', 'Field', 'Glass', 'Hearth', 'Iron',
  'Juniper', 'Kestrel', 'Lark', 'Moss', 'North', 'Oak', 'Pine', 'Reed', 'Rose', 'Storm',
  'Thorn', 'Vale', 'Winter', 'Wood', 'Wren', 'Stonebridge', 'Riverton', 'Emberly', 'Willowbrook', 'Ashford',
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
