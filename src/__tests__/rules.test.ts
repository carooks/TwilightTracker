import { describe, expect, it } from 'vitest';
import data from '../data/rules.json';
import { findRule, searchRules, type RuleEntry } from '../lib/rules';

const rules = (data as { rules: RuleEntry[] }).rules;

describe('rules data', () => {
  it('has all 89 numbered glossary topics in order', () => {
    const nums = rules.filter((r) => r.number).map((r) => r.number);
    expect(nums).toEqual(Array.from({ length: 89 }, (_, i) => i + 1));
  });

  it('keeps the numbered sub-rules and drops the card-art text', () => {
    const nebula = findRule(rules, 'Nebula')!;
    expect(nebula.text).toContain('50.3 If a space combat occurs in a nebula');
    expect(rules.some((r) => /(.)\1\1\1/.test(r.text.replace(/[\d.…-]/g, '')))).toBe(false);
  });

  it('includes the Discordant Stars clarifications', () => {
    expect(rules.filter((r) => r.source === 'ds').length).toBeGreaterThan(10);
  });
});

describe('searchRules', () => {
  it('puts a title match first', () => {
    expect(searchRules(rules, 'nebula')[0].title).toBe('Nebula');
    expect(searchRules(rules, 'space combat')[0].title).toBe('Space Combat');
  });

  it('jumps to a rule number', () => {
    expect(searchRules(rules, '49.3').map((r) => r.title)).toEqual(['Movement']);
  });

  it('needs every word to match', () => {
    const hits = searchRules(rules, 'fighters capacity');
    expect(hits.length).toBeGreaterThan(0);
    for (const r of hits) expect(r.text.toLowerCase()).toContain('fighter');
  });

  it('resolves related-topic links, including ones with a suffix', () => {
    expect(findRule(rules, 'Anti-Fighter Barrage')?.number).toBe(10);
    expect(findRule(rules, 'Leadership')?.number).toBe(45);
  });
});
