/** 'rr' = Rules Reference, 'te' = Thunder's Edge, 'ds' = Discordant Stars clarifications. */
export type RuleSource = 'rr' | 'te' | 'ds';

export interface RuleEntry {
  id: string;
  number?: number;
  title: string;
  source: RuleSource;
  text: string;
  related: string[];
}

export const RULE_SOURCE_LABELS: Record<RuleSource, string> = {
  rr: 'Rules Reference',
  te: "Thunder's Edge",
  ds: 'Discordant Stars',
};

function norm(s: string): string {
  return s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}

/**
 * Rank rules for a search. A title hit beats a text hit, and a rule number like "49.3" or "49" jumps
 * straight to that topic. Every word must appear somewhere in the entry.
 */
export function searchRules(rules: RuleEntry[], query: string): RuleEntry[] {
  const q = norm(query.trim());
  if (!q) return rules;
  const num = q.match(/^(\d{1,2})(?:\.\d+)?$/);
  if (num) {
    const n = Number(num[1]);
    const hit = rules.filter((r) => r.number === n);
    if (hit.length) return hit;
  }
  const words = q.split(/\s+/).filter(Boolean);
  const scored: { rule: RuleEntry; score: number }[] = [];
  for (const rule of rules) {
    const title = norm(rule.title);
    const text = norm(rule.text);
    if (!words.every((w) => title.includes(w) || text.includes(w))) continue;
    let score = 0;
    if (title === q) score += 1000;
    else if (title.startsWith(q)) score += 500;
    else if (title.includes(q)) score += 300;
    for (const w of words) {
      if (title.includes(w)) score += 50;
      score += Math.min(text.split(w).length - 1, 20);
    }
    if (text.includes(q)) score += 25;
    scored.push({ rule, score });
  }
  return scored.sort((a, b) => b.score - a.score).map((s) => s.rule);
}

/** Find the entry a "Related topics" name points at. */
export function findRule(rules: RuleEntry[], title: string): RuleEntry | undefined {
  const t = norm(title.trim());
  return (
    rules.find((r) => norm(r.title) === t) ??
    rules.find((r) => norm(r.title).replace(/\s*\(.*\)$/, '') === t) ??
    rules.find((r) => norm(r.title).startsWith(t))
  );
}

let cache: Promise<RuleEntry[]> | null = null;

/** About 130KB, so it loads on first open of the rules. */
export function loadRules(): Promise<RuleEntry[]> {
  if (!cache) {
    cache = import('../data/rules.json').then((m) => (m.default as { rules: RuleEntry[] }).rules);
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}
