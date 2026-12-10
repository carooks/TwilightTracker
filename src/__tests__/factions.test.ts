import { describe, expect, it } from 'vitest';
import data from '../data/factions.json';
import { factionColor, findFaction, normalizeFactionName, searchFactions, type FactionInfo } from '../lib/factions';

const factions = (data as { factions: FactionInfo[] }).factions;

describe('faction data', () => {
  it('has every base, PoK and Thunder\'s Edge faction', () => {
    const count = (s: string) => factions.filter((f) => f.source === s).length;
    expect(count('base')).toBe(17);
    expect(count('pok')).toBe(7);
    expect(count('te')).toBe(6); // 5 new factions plus Council Keleres
    expect(count('ds')).toBeGreaterThan(30);
  });

  it('has unique ids and names', () => {
    expect(new Set(factions.map((f) => f.id)).size).toBe(factions.length);
    expect(new Set(factions.map((f) => f.name)).size).toBe(factions.length);
  });

  it('gives every base and PoK faction its abilities and starting fleet', () => {
    for (const f of factions.filter((x) => x.source === 'base' || x.source === 'pok')) {
      expect(f.abilities, f.name).toBeTruthy();
      expect(f.flagship, f.name).toBeTruthy();
    }
  });

  it('gives every Thunder\'s Edge faction a breakthrough', () => {
    for (const f of factions.filter((x) => x.source === 'te')) expect(f.breakthrough, f.name).toBeTruthy();
  });
});

describe('findFaction', () => {
  it('matches the names older games stored', () => {
    expect(findFaction(factions, 'The Xxcha Kingdom')?.id).toBe('xxcha-kingdom');
    expect(findFaction(factions, "Sardakk N'orr")?.id).toBe('sardakk-n-orr');
    expect(findFaction(factions, 'The Free Systems Pact')?.name).toBe('The Free Systems Compact');
  });

  it('is forgiving about case, "The" and apostrophes', () => {
    expect(findFaction(factions, 'xxcha')?.id).toBe('xxcha-kingdom');
    expect(findFaction(factions, 'the vuil’raith cabal')?.id).toBe('vuil-raith-cabal');
    expect(findFaction(factions, 'obsidian')?.id).toBe('firmament');
  });

  it('returns nothing for ambiguous or unknown names', () => {
    expect(findFaction(factions, 'the')).toBeUndefined();
    expect(findFaction(factions, 'Homebrew Space Bees')).toBeUndefined();
    expect(findFaction(factions, '')).toBeUndefined();
  });
});

describe('searchFactions and colors', () => {
  it('needs every typed word to match', () => {
    expect(searchFactions(factions, 'jol nar').map((f) => f.id)).toEqual(['universities-of-jol-nar']);
  });

  it('normalizes names', () => {
    expect(normalizeFactionName('The  L1Z1X Mindnet!')).toBe('l1z1x mindnet');
  });

  it('keeps the colors players already know and has one for every faction', () => {
    expect(factionColor('The Arborec')).toBe('#22c55e');
    for (const f of factions) expect(factionColor(f.name)).toMatch(/^#[0-9a-f]{6}$/);
  });
});
