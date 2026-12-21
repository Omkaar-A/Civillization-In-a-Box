import { describe, expect, it } from 'vitest';
import { CELEBRATION_INTERVAL, SOCIETY_INTERVAL, STUDY_TICKS } from './constants';
import { createWorld } from './engine';
import { stepInhabitant } from './population';
import { marry, updateSociety } from './society';
import { discoverTechnology } from './technology';
import type { Building } from './types';

describe('phase 3 society systems', () => {
  it('discovers technology through research and records history', () => {
    const state = createWorld(21, 16, 16, 2);
    state.technology.research = 20;
    expect(discoverTechnology(state, 'agriculture')).toBe(true);
    expect(state.technology.discovered).toContain('agriculture');
    expect(state.technology.research).toBe(0);
    expect(state.events.some((event) => event.type === 'invention')).toBe(true);
  });

  it('forms partnerships and assigns leadership from society conditions', () => {
    const state = createWorld(22, 16, 16, 2);
    const [first, second] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'male';
    first.ageYears = 25;
    second.ageYears = 25;
    first.x = second.x;
    first.z = second.z;
    first.relationships = [{ id: second.id, affinity: 60 }];
    second.relationships = [{ id: first.id, affinity: 60 }];
    state.tick = SOCIETY_INTERVAL;

    updateSociety(state);
    expect(first.partnerId).toBe(second.id);
    expect(second.partnerId).toBe(first.id);
    expect(state.settlements[0].leaderId).not.toBeNull();
  });

  it('forms marriages readily between nearby adults', () => {
    const state = createWorld(28, 16, 16, 2);
    const [first, second] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'male';
    first.ageYears = 25;
    second.ageYears = 25;
    first.x = second.x;
    first.z = second.z;
    state.tick = SOCIETY_INTERVAL;

    updateSociety(state);
    expect(first.partnerId).toBe(second.id);
    expect(second.partnerId).toBe(first.id);
  });

  it('allows previously married adults to remarry after 30', () => {
    const state = createWorld(29, 16, 16, 2);
    const [first, second] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'male';
    first.ageYears = 35;
    second.ageYears = 40;
    first.marriageCount = 1;
    second.marriageCount = 1;

    expect(marry(state, first, second)).toBe(true);
    expect(first.partnerId).toBe(second.id);
    expect(second.partnerId).toBe(first.id);
    expect(first.marriageCount).toBe(2);
    expect(second.marriageCount).toBe(2);
  });

  it('prevents same-gender, related, and age-30 marriages', () => {
    const state = createWorld(25, 16, 16, 3);
    const [first, second, third] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'female';
    third.gender = 'male';
    first.ageYears = 25;
    second.ageYears = 25;
    third.ageYears = 25;

    expect(marry(state, first, second)).toBe(false);
    second.gender = 'male';
    second.parents = [first.id];
    expect(marry(state, first, second)).toBe(false);
    second.parents = [];
    first.ageYears = 30;
    expect(marry(state, first, third)).toBe(false);
  });

  it('keeps partnerships after someone turns 30', () => {
    const state = createWorld(26, 16, 16, 2);
    const [first, second] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'male';
    first.ageYears = 30;
    second.ageYears = 25;
    first.partnerId = second.id;
    second.partnerId = first.id;
    state.tick = SOCIETY_INTERVAL;

    updateSociety(state);
    expect(first.partnerId).toBe(second.id);
    expect(second.partnerId).toBe(first.id);
  });

  it('only divorces elderly couples during hardship', () => {
    const state = createWorld(27, 16, 16, 2);
    const [first, second] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'male';
    first.ageYears = 85;
    second.ageYears = 85;
    first.partnerId = second.id;
    second.partnerId = first.id;
    first.marriageCount = 1;
    second.marriageCount = 1;
    first.health = 100;
    second.health = 100;
    first.needs = { food: 100, water: 100, rest: 100 };
    second.needs = { food: 100, water: 100, rest: 100 };
    first.relationships = [{ id: second.id, affinity: 80 }];
    second.relationships = [{ id: first.id, affinity: 80 }];
    state.tick = SOCIETY_INTERVAL;

    updateSociety(state);
    expect(first.partnerId).toBe(second.id);

    first.health = 20;
    first.needs = { food: 0, water: 0, rest: 0 };
    second.needs = { food: 0, water: 0, rest: 0 };
    updateSociety(state);
    expect(first.partnerId).toBeNull();
    expect(second.partnerId).toBeNull();
    expect(state.events.some((event) => event.type === 'divorce')).toBe(true);
  });

  it('holds celebrations when food and cohesion are sufficient', () => {
    const state = createWorld(23, 16, 16, 2);
    const settlement = state.settlements[0];
    settlement.stockpile.food = 20;
    settlement.culture.cohesion = 60;
    state.tick = CELEBRATION_INTERVAL;

    updateSociety(state);
    expect(state.stats.celebrations).toBe(1);
    expect(settlement.culture.celebrations).toBe(1);
    expect(state.events.some((event) => event.type === 'celebration')).toBe(true);
  });

  it('educates children while they study at a school', () => {
    const state = createWorld(24, 16, 16, 1);
    const child = state.inhabitants[0];
    const settlement = state.settlements[0];
    const school: Building = {
      id: 998,
      type: 'school',
      settlementId: settlement.id,
      tileIndex: settlement.tileIndex,
      progress: 10,
      complete: true,
    };
    state.buildings.push(school);
    child.ageYears = 8;
    child.occupation = 'child';
    child.education = 0;
    child.x = (school.tileIndex % state.width) + 0.5;
    child.z = Math.floor(school.tileIndex / state.width) + 0.5;
    child.needs = { food: 100, water: 100, rest: 100 };

    stepInhabitant(state, child);
    expect(child.action).toBe('studying');
    for (let i = 0; i < STUDY_TICKS; i++) stepInhabitant(state, child);
    expect(child.education).toBeGreaterThan(0);
  });
});
