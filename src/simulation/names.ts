import { nextInt } from './rng';
import type { WorldState } from './types';

const FIRST_NAMES = [
  'Ada', 'Bram', 'Cora', 'Dain', 'Elias', 'Freya', 'Goran', 'Hana', 'Ivo', 'Jana',
  'Kess', 'Lena', 'Milo', 'Nora', 'Osric', 'Pia', 'Quinn', 'Rhea', 'Soren', 'Tala',
  'Umar', 'Vera', 'Wren', 'Xander', 'Yara', 'Zane', 'Alba', 'Boris', 'Cyra', 'Dmitri',
  'Esme', 'Florian', 'Greta', 'Haru', 'Ingrid', 'Jonas', 'Katya', 'Liam', 'Mira', 'Nikolai',
  'Orla', 'Pavel', 'Rosa', 'Stellan', 'Thalia', 'Ulric', 'Violet', 'Winter', 'Yusuf', 'Zora',
  'Ansel', 'Briar', 'Calla', 'Dorian', 'Elowen', 'Fenn', 'Galen', 'Isolde', 'Jorah', 'Kira',
  'Leif', 'Maren', 'Nico', 'Opal', 'Rook', 'Sable', 'Tovin', 'Una', 'Vale', 'Wyn',
] as const;

const SURNAMES = [
  'Stone', 'River', 'Ember', 'Willow', 'Ash', 'Brook', 'Field', 'Glass', 'Hearth', 'Iron',
  'Juniper', 'Kestrel', 'Lark', 'Moss', 'North', 'Oak', 'Pine', 'Reed', 'Rose', 'Storm',
  'Thorn', 'Vale', 'Winter', 'Wood', 'Wren', 'Stonebridge', 'Riverton', 'Emberly', 'Willowbrook', 'Ashford',
] as const;

export function createUniqueName(state: WorldState, usedNames?: Set<string>): string {
  const used = usedNames ?? new Set(state.inhabitants.map((inhabitant) => inhabitant.name));
  for (let attempt = 0; attempt < 200; attempt++) {
    const first = FIRST_NAMES[nextInt(state, 0, FIRST_NAMES.length - 1)];
    const last = SURNAMES[nextInt(state, 0, SURNAMES.length - 1)];
    const name = `${first} ${last}`;
    if (!used.has(name)) return name;
  }
  const first = FIRST_NAMES[nextInt(state, 0, FIRST_NAMES.length - 1)];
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
    if (!inhabitant.name || used.has(inhabitant.name)) {
      inhabitant.name = createUniqueName(state, used);
    }
    used.add(inhabitant.name);
  }
}
